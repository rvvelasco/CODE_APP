import { ETIQUETA_ESTADO_PEDIDO, type EstadoPedido, type PedidoDTO } from "@app/shared";
import { z } from "zod";
import { notificar } from "../lib/push";
import { prisma } from "../lib/prisma";
import { normalizarDocumento, normalizarEmail } from "../lib/validar";
import { obtenerConfig } from "./config";
import { acreditarCompra, revertirCompra } from "./puntos";

const ESTADOS_QUE_SUMAN: EstadoPedido[] = ["PAGADO", "DESPACHADO", "ENTREGADO"];

/** Datos de un pedido de Tienda Nube tal como los manda el Code System. */
export const esquemaPedido = z.object({
  pedidoId: z.union([z.string(), z.number()]).transform(String),
  numero: z.number().int().nullish(),
  email: z.string().nullish(),
  documento: z.string().nullish(),
  nombre: z.string().nullish(),
  total: z.union([z.string(), z.number()]).transform(String),
  fecha: z.coerce.date(),
  // Valores crudos de Tienda Nube.
  estado: z.string().nullish(), // open | closed | cancelled
  estadoPago: z.string().nullish(), // pending | authorized | paid | refunded | voided | abandoned
  estadoEnvio: z.string().nullish(), // unpacked | unfulfilled | fulfilled | shipped | delivered
  pagadoEn: z.coerce.date().nullish(),
  despachadoEn: z.coerce.date().nullish(),
  canceladoEn: z.coerce.date().nullish(),
  urlSeguimiento: z.string().url().nullish(),
});
export type DatosPedido = z.infer<typeof esquemaPedido>;

/** Traduce los estados de Tienda Nube a lo que ve el cliente en la app. */
export function estadoDesdeTiendaNube(p: {
  estado?: string | null;
  estadoPago?: string | null;
  estadoEnvio?: string | null;
  despachadoEn?: Date | null;
  canceladoEn?: Date | null;
}): EstadoPedido {
  const pago = p.estadoPago?.toLowerCase() ?? "";
  const envio = p.estadoEnvio?.toLowerCase() ?? "";
  if (p.estado?.toLowerCase() === "cancelled" || p.canceladoEn) return "CANCELADO";
  if (["refunded", "voided", "abandoned"].includes(pago)) return "CANCELADO";
  if (pago !== "paid") return "PAGO_PENDIENTE";
  if (envio === "delivered") return "ENTREGADO";
  if (p.despachadoEn || ["shipped", "fulfilled"].includes(envio)) return "DESPACHADO";
  return "PAGADO";
}

/**
 * Alta o actualización de un pedido web. Si el comprador tiene cuenta (mismo
 * mail verificado) se le vincula y se acreditan o revierten sus puntos.
 */
export async function procesarPedido(datos: DatosPedido): Promise<void> {
  const email = normalizarEmail(datos.email);
  const estado = estadoDesdeTiendaNube(datos);
  const anterior = await prisma.pedido.findUnique({ where: { tnId: datos.pedidoId } });
  const usuario = email ? await prisma.usuario.findUnique({ where: { email } }) : null;

  const pedido = await prisma.pedido.upsert({
    where: { tnId: datos.pedidoId },
    create: {
      tnId: datos.pedidoId,
      numero: datos.numero ?? null,
      email,
      documento: normalizarDocumento(datos.documento),
      nombreCliente: datos.nombre ?? null,
      total: datos.total,
      fecha: datos.fecha,
      estado,
      tnEstado: datos.estado ?? null,
      tnEstadoPago: datos.estadoPago ?? null,
      tnEstadoEnvio: datos.estadoEnvio ?? null,
      pagadoEn: datos.pagadoEn ?? null,
      despachadoEn: datos.despachadoEn ?? null,
      canceladoEn: datos.canceladoEn ?? null,
      urlSeguimiento: datos.urlSeguimiento ?? null,
      usuarioId: usuario?.id ?? null,
    },
    update: {
      numero: datos.numero ?? undefined,
      email,
      total: datos.total,
      estado,
      tnEstado: datos.estado ?? null,
      tnEstadoPago: datos.estadoPago ?? null,
      tnEstadoEnvio: datos.estadoEnvio ?? null,
      pagadoEn: datos.pagadoEn ?? null,
      despachadoEn: datos.despachadoEn ?? null,
      canceladoEn: datos.canceladoEn ?? null,
      urlSeguimiento: datos.urlSeguimiento ?? null,
      ...(usuario ? { usuarioId: usuario.id } : {}),
    },
  });

  if (!pedido.usuarioId) return;
  await aplicarPuntosDePedido(pedido.id);

  const despachoNuevo =
    estado === "DESPACHADO" && anterior?.estado !== "DESPACHADO" && anterior?.estado !== "ENTREGADO";
  if (despachoNuevo) {
    notificar([pedido.usuarioId], {
      titulo: "Tu pedido está en camino",
      cuerpo: `El pedido #${pedido.numero ?? ""} fue despachado.`,
      datos: { tipo: "pedido", id: pedido.id },
    });
  }
}

/** Acredita o revierte los puntos de un pedido según su estado actual. */
async function aplicarPuntosDePedido(pedidoId: string): Promise<void> {
  const pedido = await prisma.pedido.findUniqueOrThrow({ where: { id: pedidoId } });
  if (!pedido.usuarioId) return;
  const usuarioId = pedido.usuarioId;
  const etiqueta = `pedido web #${pedido.numero ?? pedido.tnId}`;

  if (pedido.estado === "CANCELADO") {
    await prisma.$transaction((tx) =>
      revertirCompra(tx, { origen: "WEB", referencia: pedido.tnId, descripcion: `Se canceló el ${etiqueta}` }),
    );
    return;
  }
  if (!ESTADOS_QUE_SUMAN.includes(pedido.estado as EstadoPedido)) return;
  const puntos = await prisma.$transaction((tx) =>
    acreditarCompra(tx, {
      usuarioId,
      origen: "WEB",
      referencia: pedido.tnId,
      total: pedido.total,
      descripcion: `Compra ${etiqueta}`,
    }),
  );
  if (puntos > 0) {
    notificar([usuarioId], {
      titulo: `Sumaste ${puntos} puntos`,
      cuerpo: `Por tu ${etiqueta}. Vas a poder usarlos en unos días.`,
      datos: { tipo: "puntos" },
    });
  }
}

/**
 * Vincula a un usuario los pedidos hechos con su mail antes de tener cuenta.
 * Solo suman puntos los de los últimos `diasRetroactivos` días.
 */
export async function vincularPedidosPorEmail(usuarioId: string, email: string): Promise<void> {
  const sueltos = await prisma.pedido.findMany({ where: { email, usuarioId: null } });
  if (sueltos.length === 0) return;
  const config = await obtenerConfig();
  const desde = new Date(Date.now() - config.diasRetroactivos * 24 * 60 * 60 * 1000);
  await prisma.pedido.updateMany({ where: { email, usuarioId: null }, data: { usuarioId } });
  for (const p of sueltos) {
    if (p.fecha >= desde) await aplicarPuntosDePedido(p.id);
  }
}

export async function pedidosDeUsuario(usuarioId: string): Promise<PedidoDTO[]> {
  const pedidos = await prisma.pedido.findMany({
    where: { usuarioId },
    orderBy: { fecha: "desc" },
    take: 50,
  });
  const lotes = await prisma.lotePuntos.findMany({
    where: { origen: "WEB", referencia: { in: pedidos.map((p) => p.tnId) }, anulado: false },
    select: { referencia: true, puntos: true },
  });
  const puntosPor = new Map(lotes.map((l) => [l.referencia, l.puntos]));
  return pedidos.map((p) => ({
    id: p.id,
    numero: p.numero,
    fecha: p.fecha.toISOString(),
    total: p.total.toFixed(2),
    estado: p.estado as EstadoPedido,
    etiquetaEstado: ETIQUETA_ESTADO_PEDIDO[p.estado as EstadoPedido] ?? p.estado,
    despachadoEn: p.despachadoEn?.toISOString() ?? null,
    urlSeguimiento: p.urlSeguimiento,
    puntos: puntosPor.get(p.tnId) ?? null,
  }));
}
