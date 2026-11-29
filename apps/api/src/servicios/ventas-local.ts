import { z } from "zod";
import { notificar } from "../lib/push";
import { prisma } from "../lib/prisma";
import { normalizarDocumento } from "../lib/validar";
import { obtenerConfig } from "./config";
import { acreditarCompra, revertirCompra } from "./puntos";

/** Venta del POS de un local, enviada por el Code System. */
export const esquemaVentaLocal = z.object({
  ventaId: z.union([z.string(), z.number()]).transform(String),
  total: z.union([z.string(), z.number()]).transform(String),
  fecha: z.coerce.date(),
  local: z.string().nullish(),
  // El cajero identifica al cliente escaneando el QR de la app (preferido)
  // o cargando su documento.
  codigoQr: z.string().nullish(),
  documento: z.string().nullish(),
});

export const esquemaAnulacionLocal = z.object({
  ventaId: z.union([z.string(), z.number()]).transform(String),
});

export async function procesarVentaLocal(datos: z.infer<typeof esquemaVentaLocal>): Promise<void> {
  const config = await obtenerConfig();
  const documento = normalizarDocumento(datos.documento);
  let usuarioId: string | null = null;
  if (datos.codigoQr) {
    const u = await prisma.usuario.findUnique({ where: { codigoQr: datos.codigoQr.toUpperCase() } });
    usuarioId = u?.id ?? null;
  }
  if (!usuarioId && documento) {
    const u = await prisma.usuario.findUnique({ where: { documento } });
    usuarioId = u?.id ?? null;
  }

  const venta = await prisma.ventaLocal.upsert({
    where: { ventaId: datos.ventaId },
    create: {
      ventaId: datos.ventaId,
      total: datos.total,
      fecha: datos.fecha,
      local: datos.local ?? null,
      documento,
      usuarioId,
    },
    update: {},
  });

  if (!config.puntosEnLocal || !venta.usuarioId || venta.anulada) return;
  const donde = venta.local ? ` en ${venta.local}` : " en el local";
  const puntos = await prisma.$transaction((tx) =>
    acreditarCompra(tx, {
      usuarioId: venta.usuarioId!,
      origen: "LOCAL",
      referencia: venta.ventaId,
      total: venta.total,
      descripcion: `Compra${donde}`,
    }),
  );
  if (puntos > 0) {
    notificar([venta.usuarioId], {
      titulo: `Sumaste ${puntos} puntos`,
      cuerpo: `Por tu compra${donde}.`,
      datos: { tipo: "puntos" },
    });
  }
}

export async function procesarAnulacionLocal(datos: z.infer<typeof esquemaAnulacionLocal>): Promise<void> {
  const venta = await prisma.ventaLocal.findUnique({ where: { ventaId: datos.ventaId } });
  if (!venta || venta.anulada) return;
  await prisma.ventaLocal.update({ where: { id: venta.id }, data: { anulada: true } });
  await prisma.$transaction((tx) =>
    revertirCompra(tx, {
      origen: "LOCAL",
      referencia: venta.ventaId,
      descripcion: `Se anuló una compra${venta.local ? ` en ${venta.local}` : " en el local"}`,
    }),
  );
}
