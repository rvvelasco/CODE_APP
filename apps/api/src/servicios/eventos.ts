import { esValor, TIPOS_EVENTO_CODE_SYSTEM } from "@app/shared";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ErrorApp } from "../lib/errores";
import { prisma } from "../lib/prisma";
import { validar } from "../lib/validar";
import { esquemaPedido, procesarPedido } from "./pedidos";
import {
  esquemaAnulacionLocal,
  esquemaVentaLocal,
  procesarAnulacionLocal,
  procesarVentaLocal,
} from "./ventas-local";

export const esquemaEvento = z.object({
  // id único del evento, generado por el Code System. Reenviar el mismo id no
  // duplica nada (se responde "ya procesado").
  id: z.string().min(1).max(200),
  tipo: z.string(),
  datos: z.record(z.string(), z.unknown()),
});

export type ResultadoEvento = "procesado" | "ya_procesado";

export async function recibirEvento(evento: z.infer<typeof esquemaEvento>): Promise<ResultadoEvento> {
  if (!esValor(TIPOS_EVENTO_CODE_SYSTEM, evento.tipo)) {
    throw new ErrorApp(400, "TIPO_DESCONOCIDO", `Tipo de evento desconocido: ${evento.tipo}`);
  }
  const previo = await prisma.eventoRecibido.findUnique({ where: { id: evento.id } });
  if (previo?.procesadoEn) return "ya_procesado";
  if (!previo) {
    try {
      await prisma.eventoRecibido.create({
        data: { id: evento.id, tipo: evento.tipo, datos: evento.datos as Prisma.InputJsonValue },
      });
    } catch (e) {
      // Llegó el mismo evento dos veces al mismo tiempo: lo procesa el primero.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "ya_procesado";
      throw e;
    }
  }

  try {
    switch (evento.tipo) {
      case "pedido.actualizado":
        await procesarPedido(validar(esquemaPedido, evento.datos));
        break;
      case "venta_local.registrada":
        await procesarVentaLocal(validar(esquemaVentaLocal, evento.datos));
        break;
      case "venta_local.anulada":
        await procesarAnulacionLocal(validar(esquemaAnulacionLocal, evento.datos));
        break;
    }
  } catch (e) {
    // Queda registrado el error; el Code System puede reintentar con el mismo id.
    await prisma.eventoRecibido.update({
      where: { id: evento.id },
      data: { error: e instanceof Error ? e.message : String(e) },
    });
    throw e;
  }
  await prisma.eventoRecibido.update({
    where: { id: evento.id },
    data: { procesadoEn: new Date(), error: null },
  });
  return "procesado";
}
