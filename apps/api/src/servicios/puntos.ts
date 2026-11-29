import {
  calcularPuntos,
  fechaDisponible,
  fechaVencimiento,
  nivelPara,
  proximoNivel,
  type MovimientoDTO,
  type OrigenPuntos,
  type Plan,
  type ResumenPuntosDTO,
  type TipoMovimiento,
} from "@app/shared";
import type { Decimal } from "@prisma/client/runtime/library";
import { ErrorApp } from "../lib/errores";
import { bloquearUsuario, prisma, type Tx } from "../lib/prisma";
import { obtenerConfig } from "./config";

// Motor de puntos.
//
// - Cada acreditación es un LOTE con `restantes`; el saldo es la suma de los
//   lotes vigentes menos la deuda del usuario.
// - Los puntos quedan pendientes hasta `disponibleDesde` (cubre cancelaciones
//   y el botón de arrepentimiento) y vencen en `venceEn`.
// - Se gastan por orden de vencimiento (FIFO).
// - Si se cancela una compra cuyos puntos ya se usaron, lo usado queda como
//   deuda y se descuenta de las próximas acreditaciones.
// - Toda operación que cambia el saldo bloquea la fila del usuario.

const UN_DIA = 24 * 60 * 60 * 1000;
const ORIGENES_DE_COMPRA: OrigenPuntos[] = ["WEB", "LOCAL"];

function lotesUsables(usuarioId: string, ahora: Date) {
  return {
    usuarioId,
    anulado: false,
    restantes: { gt: 0 },
    disponibleDesde: { lte: ahora },
    OR: [{ venceEn: null }, { venceEn: { gt: ahora } }],
  };
}

async function registrar(
  tx: Tx,
  datos: {
    usuarioId: string;
    tipo: TipoMovimiento;
    puntos: number;
    descripcion: string;
    loteId?: string;
    canjeId?: string;
  },
) {
  return tx.movimientoPuntos.create({ data: datos });
}

/** Puntos ganados por compras en los últimos 12 meses (definen el nivel). */
export async function puntosUltimoAnio(db: Tx | typeof prisma, usuarioId: string): Promise<number> {
  const r = await db.lotePuntos.aggregate({
    where: {
      usuarioId,
      anulado: false,
      origen: { in: ORIGENES_DE_COMPRA },
      creadoEn: { gte: new Date(Date.now() - 365 * UN_DIA) },
    },
    _sum: { puntos: true },
  });
  return r._sum.puntos ?? 0;
}

export async function saldo(db: Tx | typeof prisma, usuarioId: string, ahora = new Date()) {
  const [usables, pendientes, usuario] = await Promise.all([
    db.lotePuntos.aggregate({ where: lotesUsables(usuarioId, ahora), _sum: { restantes: true } }),
    db.lotePuntos.aggregate({
      where: { usuarioId, anulado: false, restantes: { gt: 0 }, disponibleDesde: { gt: ahora } },
      _sum: { restantes: true },
    }),
    db.usuario.findUniqueOrThrow({ where: { id: usuarioId }, select: { puntosDeuda: true } }),
  ]);
  const brutos = usables._sum.restantes ?? 0;
  return {
    disponibles: Math.max(0, brutos - usuario.puntosDeuda),
    pendientes: pendientes._sum.restantes ?? 0,
    deuda: usuario.puntosDeuda,
  };
}

/**
 * Acredita los puntos de una compra. Es idempotente: la misma (origen,
 * referencia) nunca acredita dos veces. Devuelve los puntos acreditados
 * (0 si la compra no genera puntos o ya estaba acreditada).
 */
export async function acreditarCompra(
  tx: Tx,
  datos: {
    usuarioId: string;
    origen: "WEB" | "LOCAL";
    referencia: string;
    total: Decimal | string | number;
    descripcion: string;
    ahora?: Date;
  },
): Promise<number> {
  const ahora = datos.ahora ?? new Date();
  await bloquearUsuario(tx, datos.usuarioId);
  const existente = await tx.lotePuntos.findUnique({
    where: { origen_referencia: { origen: datos.origen, referencia: datos.referencia } },
  });
  if (existente) return 0;

  const config = await obtenerConfig(tx);
  const usuario = await tx.usuario.findUniqueOrThrow({ where: { id: datos.usuarioId } });
  const nivel = nivelPara(await puntosUltimoAnio(tx, usuario.id), config.niveles);
  const puntos = calcularPuntos(datos.total.toString(), {
    config,
    plan: usuario.plan as Plan,
    nivel,
  });
  if (puntos <= 0) return 0;
  await crearLote(tx, {
    usuarioId: usuario.id,
    origen: datos.origen,
    referencia: datos.referencia,
    puntos,
    disponibleDesde: fechaDisponible(ahora, config),
    venceEn: fechaVencimiento(ahora, config),
    descripcion: datos.descripcion,
  });
  return puntos;
}

/** Crea un lote y su movimiento; si el usuario tiene deuda, se salda primero. */
async function crearLote(
  tx: Tx,
  d: {
    usuarioId: string;
    origen: OrigenPuntos;
    referencia: string;
    puntos: number;
    disponibleDesde: Date;
    venceEn: Date | null;
    descripcion: string;
  },
) {
  const usuario = await tx.usuario.findUniqueOrThrow({ where: { id: d.usuarioId } });
  const pagoDeuda = Math.min(usuario.puntosDeuda, d.puntos);
  if (pagoDeuda > 0) {
    await tx.usuario.update({
      where: { id: d.usuarioId },
      data: { puntosDeuda: { decrement: pagoDeuda } },
    });
  }
  const lote = await tx.lotePuntos.create({
    data: {
      usuarioId: d.usuarioId,
      origen: d.origen,
      referencia: d.referencia,
      puntos: d.puntos,
      restantes: d.puntos - pagoDeuda,
      disponibleDesde: d.disponibleDesde,
      venceEn: d.venceEn,
    },
  });
  const nota = pagoDeuda > 0 ? ` (${pagoDeuda} saldan una deuda anterior)` : "";
  await registrar(tx, {
    usuarioId: d.usuarioId,
    tipo: "ACREDITACION",
    puntos: d.puntos,
    descripcion: d.descripcion + nota,
    loteId: lote.id,
  });
  return lote;
}

/**
 * Revierte los puntos de una compra cancelada. Lo que ya se había usado pasa a
 * deuda. Devuelve los puntos revertidos (0 si no había lote o ya estaba anulado).
 */
export async function revertirCompra(
  tx: Tx,
  datos: { origen: "WEB" | "LOCAL"; referencia: string; descripcion: string },
): Promise<number> {
  const lote = await tx.lotePuntos.findUnique({
    where: { origen_referencia: { origen: datos.origen, referencia: datos.referencia } },
  });
  if (!lote || lote.anulado) return 0;
  await bloquearUsuario(tx, lote.usuarioId);
  const actual = await tx.lotePuntos.findUniqueOrThrow({ where: { id: lote.id } });
  if (actual.anulado) return 0;

  const consumido = actual.puntos - actual.restantes - actual.vencidos;
  await tx.lotePuntos.update({
    where: { id: actual.id },
    data: { anulado: true, restantes: 0 },
  });
  if (consumido > 0) {
    await tx.usuario.update({
      where: { id: actual.usuarioId },
      data: { puntosDeuda: { increment: consumido } },
    });
  }
  await registrar(tx, {
    usuarioId: actual.usuarioId,
    tipo: "REVERSION",
    puntos: -actual.puntos,
    descripcion: datos.descripcion,
    loteId: actual.id,
  });
  return actual.puntos;
}

/**
 * Descuenta puntos de los lotes usables, primero los que vencen antes.
 * Debe llamarse con el usuario ya bloqueado. Devuelve de qué lotes salieron.
 */
export async function consumir(
  tx: Tx,
  usuarioId: string,
  puntos: number,
  ahora = new Date(),
): Promise<{ loteId: string; puntos: number }[]> {
  const { disponibles } = await saldo(tx, usuarioId, ahora);
  if (disponibles < puntos) {
    throw new ErrorApp(409, "PUNTOS_INSUFICIENTES", `Te faltan ${puntos - disponibles} puntos.`);
  }
  const lotes = await tx.lotePuntos.findMany({
    where: lotesUsables(usuarioId, ahora),
    orderBy: [{ venceEn: { sort: "asc", nulls: "last" } }, { creadoEn: "asc" }],
  });
  const consumos: { loteId: string; puntos: number }[] = [];
  let falta = puntos;
  for (const lote of lotes) {
    if (falta === 0) break;
    const usar = Math.min(lote.restantes, falta);
    await tx.lotePuntos.update({ where: { id: lote.id }, data: { restantes: { decrement: usar } } });
    consumos.push({ loteId: lote.id, puntos: usar });
    falta -= usar;
  }
  return consumos;
}

/** Devuelve puntos consumidos (canje anulado o vencido sin usar). */
export async function devolverConsumos(
  tx: Tx,
  usuarioId: string,
  consumos: { loteId: string; puntos: number }[],
): Promise<void> {
  for (const c of consumos) {
    const lote = await tx.lotePuntos.findUniqueOrThrow({ where: { id: c.loteId } });
    if (lote.anulado) {
      // La compra se canceló después del canje: lo consumido ya está como deuda.
      const u = await tx.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
      const baja = Math.min(u.puntosDeuda, c.puntos);
      if (baja > 0)
        await tx.usuario.update({ where: { id: usuarioId }, data: { puntosDeuda: { decrement: baja } } });
    } else {
      await tx.lotePuntos.update({ where: { id: lote.id }, data: { restantes: { increment: c.puntos } } });
    }
  }
}

/** Ajuste manual del admin (positivo o negativo). Lo que no alcance a descontar queda como deuda. */
export async function ajustar(
  usuarioId: string,
  puntos: number,
  motivo: string,
): Promise<void> {
  if (!Number.isInteger(puntos) || puntos === 0) {
    throw new ErrorApp(400, "AJUSTE_INVALIDO", "El ajuste tiene que ser un entero distinto de 0");
  }
  await prisma.$transaction(async (tx) => {
    await bloquearUsuario(tx, usuarioId);
    if (puntos > 0) {
      const ahora = new Date();
      const config = await obtenerConfig(tx);
      await crearLote(tx, {
        usuarioId,
        origen: "AJUSTE",
        referencia: `ajuste-${ahora.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
        puntos,
        disponibleDesde: ahora,
        venceEn: fechaVencimiento(ahora, config),
        descripcion: `Ajuste: ${motivo}`,
      });
      return;
    }
    const aDescontar = -puntos;
    const { disponibles } = await saldo(tx, usuarioId);
    const desdeSaldo = Math.min(disponibles, aDescontar);
    if (desdeSaldo > 0) await consumir(tx, usuarioId, desdeSaldo);
    const aDeuda = aDescontar - desdeSaldo;
    if (aDeuda > 0)
      await tx.usuario.update({ where: { id: usuarioId }, data: { puntosDeuda: { increment: aDeuda } } });
    await registrar(tx, { usuarioId, tipo: "AJUSTE", puntos, descripcion: `Ajuste: ${motivo}` });
  });
}

/** Vence los lotes cuya fecha pasó. Lo corre el job diario. Devuelve cuántos puntos vencieron. */
export async function vencerLotes(ahora = new Date()): Promise<number> {
  const vencidos = await prisma.lotePuntos.findMany({
    where: { anulado: false, restantes: { gt: 0 }, venceEn: { lte: ahora } },
    select: { id: true, usuarioId: true },
  });
  let total = 0;
  for (const { id, usuarioId } of vencidos) {
    total += await prisma.$transaction(async (tx) => {
      await bloquearUsuario(tx, usuarioId);
      const lote = await tx.lotePuntos.findUniqueOrThrow({ where: { id } });
      if (lote.anulado || lote.restantes <= 0) return 0;
      await tx.lotePuntos.update({
        where: { id },
        data: { restantes: 0, vencidos: { increment: lote.restantes } },
      });
      await registrar(tx, {
        usuarioId,
        tipo: "VENCIMIENTO",
        puntos: -lote.restantes,
        descripcion: "Vencieron puntos sin usar",
        loteId: id,
      });
      return lote.restantes;
    });
  }
  return total;
}

export async function resumen(usuarioId: string): Promise<ResumenPuntosDTO> {
  const ahora = new Date();
  const config = await obtenerConfig();
  const [s, anio, proximo] = await Promise.all([
    saldo(prisma, usuarioId, ahora),
    puntosUltimoAnio(prisma, usuarioId),
    prisma.lotePuntos.findFirst({
      where: { ...lotesUsables(usuarioId, ahora), venceEn: { gt: ahora } },
      orderBy: { venceEn: "asc" },
    }),
  ]);
  let proximoVencimiento: ResumenPuntosDTO["proximoVencimiento"] = null;
  if (proximo?.venceEn) {
    const mismoDia = await prisma.lotePuntos.aggregate({
      where: {
        ...lotesUsables(usuarioId, ahora),
        venceEn: { gte: proximo.venceEn, lt: new Date(proximo.venceEn.getTime() + UN_DIA) },
      },
      _sum: { restantes: true },
    });
    proximoVencimiento = {
      puntos: mismoDia._sum.restantes ?? proximo.restantes,
      fecha: proximo.venceEn.toISOString(),
    };
  }
  const nivel = nivelPara(anio, config.niveles);
  const prox = proximoNivel(anio, config.niveles);
  return {
    ...s,
    proximoVencimiento,
    puntosUltimoAnio: anio,
    nivel: { nombre: nivel.nombre, multiplicador: nivel.multiplicador },
    proximoNivel: prox ? { nombre: prox.nivel.nombre, faltan: prox.faltan } : null,
  };
}

export async function historial(
  usuarioId: string,
  opciones: { limite?: number; antesDe?: string } = {},
): Promise<MovimientoDTO[]> {
  const limite = Math.min(Math.max(opciones.limite ?? 30, 1), 100);
  const movimientos = await prisma.movimientoPuntos.findMany({
    where: {
      usuarioId,
      ...(opciones.antesDe ? { creadoEn: { lt: new Date(opciones.antesDe) } } : {}),
    },
    orderBy: { creadoEn: "desc" },
    take: limite,
  });
  const loteIds = movimientos.filter((m) => m.tipo === "ACREDITACION" && m.loteId).map((m) => m.loteId!);
  const lotes = await prisma.lotePuntos.findMany({
    where: { id: { in: loteIds } },
    select: { id: true, disponibleDesde: true },
  });
  const disp = new Map(lotes.map((l) => [l.id, l.disponibleDesde]));
  return movimientos.map((m) => ({
    id: m.id,
    tipo: m.tipo as TipoMovimiento,
    puntos: m.puntos,
    descripcion: m.descripcion,
    fecha: m.creadoEn.toISOString(),
    disponibleDesde: m.loteId ? (disp.get(m.loteId)?.toISOString() ?? null) : null,
  }));
}
