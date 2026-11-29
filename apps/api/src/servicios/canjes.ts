import type { CanjeDTO, EstadoCanje, PremioDTO, TipoPremio } from "@app/shared";
import type { Canje, Premio } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { codigoLegible } from "../lib/cripto";
import { ErrorApp, noEncontrado } from "../lib/errores";
import { bloquearUsuario, prisma, type Tx } from "../lib/prisma";
import { obtenerConfig } from "./config";
import { consumir, devolverConsumos } from "./puntos";

export function premioDTO(p: Premio): PremioDTO {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    costoPuntos: p.costoPuntos,
    tipo: p.tipo as TipoPremio,
    valor: p.valor?.toFixed(2) ?? null,
    imagenUrl: p.imagenUrl,
    soloPremium: p.soloPremium,
    stock: p.stock,
  };
}

export function canjeDTO(c: Canje & { premio: Premio }): CanjeDTO {
  return {
    id: c.id,
    codigo: c.codigo,
    premio: { id: c.premio.id, nombre: c.premio.nombre, tipo: c.premio.tipo as TipoPremio },
    puntos: c.puntos,
    estado: c.estado as EstadoCanje,
    venceEn: c.venceEn.toISOString(),
    creadoEn: c.creadoEn.toISOString(),
  };
}

export async function premiosActivos(): Promise<PremioDTO[]> {
  const premios = await prisma.premio.findMany({
    where: { activo: true, OR: [{ stock: null }, { stock: { gt: 0 } }] },
    orderBy: [{ orden: "asc" }, { costoPuntos: "asc" }],
  });
  return premios.map(premioDTO);
}

/** Canjea un premio: descuenta los puntos y emite un código para usar en la web o el local. */
export async function canjear(usuarioId: string, premioId: string): Promise<CanjeDTO> {
  const config = await obtenerConfig();
  for (let intento = 0; intento < 3; intento++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await bloquearUsuario(tx, usuarioId);
        const premio = await tx.premio.findUnique({ where: { id: premioId } });
        if (!premio || !premio.activo) throw noEncontrado("Premio");
        const usuario = await tx.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
        if (premio.soloPremium && usuario.plan !== "PREMIUM") {
          throw new ErrorApp(403, "SOLO_PREMIUM", "Este premio es para cuentas con suscripción.");
        }
        if (premio.stock !== null) {
          // Descuento condicional: si otro canje se llevó la última unidad, no pasa.
          const r = await tx.premio.updateMany({
            where: { id: premio.id, stock: { gt: 0 } },
            data: { stock: { decrement: 1 } },
          });
          if (r.count === 0) throw new ErrorApp(409, "SIN_STOCK", "Este premio se agotó.");
        }
        const consumos = await consumir(tx, usuarioId, premio.costoPuntos);
        const canje = await tx.canje.create({
          data: {
            codigo: codigoLegible(8),
            usuarioId,
            premioId: premio.id,
            puntos: premio.costoPuntos,
            venceEn: new Date(Date.now() + config.diasValidezCanje * 24 * 60 * 60 * 1000),
            consumos: { create: consumos },
          },
          include: { premio: true },
        });
        await tx.movimientoPuntos.create({
          data: {
            usuarioId,
            tipo: "CANJE",
            puntos: -premio.costoPuntos,
            descripcion: `Canje: ${premio.nombre}`,
            canjeId: canje.id,
          },
        });
        return canjeDTO(canje);
      });
    } catch (e) {
      // Código repetido (muy improbable): se reintenta con otro.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new Error("No se pudo generar un código de canje único");
}

export async function canjesDeUsuario(usuarioId: string): Promise<CanjeDTO[]> {
  const canjes = await prisma.canje.findMany({
    where: { usuarioId },
    include: { premio: true },
    orderBy: { creadoEn: "desc" },
    take: 50,
  });
  return canjes.map(canjeDTO);
}

/** Para el Code System: datos de un canje a partir de su código (web o caja). */
export async function buscarCanje(codigo: string) {
  const canje = await prisma.canje.findUnique({
    where: { codigo: codigo.toUpperCase() },
    include: { premio: true, usuario: { select: { nombre: true, email: true, documento: true } } },
  });
  if (!canje) throw noEncontrado("Canje");
  return {
    ...canjeDTO(canje),
    valor: canje.premio.valor?.toFixed(2) ?? null,
    cliente: canje.usuario,
    usable: canje.estado === "EMITIDO" && canje.venceEn > new Date(),
  };
}

/** El Code System avisa que el código se usó (en el POS o en un pedido web). */
export async function marcarCanjeUsado(codigo: string, donde: string) {
  const r = await prisma.canje.updateMany({
    where: { codigo: codigo.toUpperCase(), estado: "EMITIDO", venceEn: { gt: new Date() } },
    data: { estado: "USADO", usadoEn: new Date(), usadoDonde: donde },
  });
  if (r.count === 0) {
    throw new ErrorApp(409, "CANJE_NO_USABLE", "El código no existe, ya se usó, venció o fue anulado.");
  }
  return buscarCanje(codigo);
}

/** Anula un canje sin usar y devuelve los puntos (y la unidad de stock). */
async function cerrarCanjeDevolviendo(
  tx: Tx,
  canjeId: string,
  estadoFinal: "ANULADO" | "VENCIDO",
): Promise<boolean> {
  const canje = await tx.canje.findUniqueOrThrow({
    where: { id: canjeId },
    include: { consumos: true, premio: true },
  });
  await bloquearUsuario(tx, canje.usuarioId);
  const r = await tx.canje.updateMany({
    where: { id: canjeId, estado: "EMITIDO" },
    data: { estado: estadoFinal },
  });
  if (r.count === 0) return false;
  await devolverConsumos(tx, canje.usuarioId, canje.consumos);
  if (canje.premio.stock !== null) {
    await tx.premio.update({ where: { id: canje.premioId }, data: { stock: { increment: 1 } } });
  }
  await tx.movimientoPuntos.create({
    data: {
      usuarioId: canje.usuarioId,
      tipo: "DEVOLUCION_CANJE",
      puntos: canje.puntos,
      descripcion:
        estadoFinal === "VENCIDO"
          ? `Venció sin usar: ${canje.premio.nombre} (te devolvimos los puntos)`
          : `Se anuló el canje: ${canje.premio.nombre}`,
      canjeId: canje.id,
    },
  });
  return true;
}

export async function anularCanje(codigo: string): Promise<void> {
  const canje = await prisma.canje.findUnique({ where: { codigo: codigo.toUpperCase() } });
  if (!canje) throw noEncontrado("Canje");
  const ok = await prisma.$transaction((tx) => cerrarCanjeDevolviendo(tx, canje.id, "ANULADO"));
  if (!ok) throw new ErrorApp(409, "CANJE_NO_ANULABLE", "Solo se puede anular un canje sin usar.");
}

/** Job diario: canjes vencidos sin usar devuelven sus puntos. */
export async function vencerCanjes(ahora = new Date()): Promise<number> {
  const vencidos = await prisma.canje.findMany({
    where: { estado: "EMITIDO", venceEn: { lte: ahora } },
    select: { id: true },
  });
  let n = 0;
  for (const { id } of vencidos) {
    if (await prisma.$transaction((tx) => cerrarCanjeDevolviendo(tx, id, "VENCIDO"))) n++;
  }
  return n;
}
