import { CONFIG_POR_DEFECTO, type ConfigNegocio } from "@app/shared";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma, type Tx } from "../lib/prisma";

export const esquemaConfig = z
  .object({
    pesosPorPunto: z.number().positive(),
    diasPendiente: z.number().int().min(0).max(365),
    mesesVencimiento: z.number().int().min(0).max(120),
    multiplicadorPremium: z.number().min(1).max(10),
    puntosEnLocal: z.boolean(),
    diasRetroactivos: z.number().int().min(0).max(3650),
    diasValidezCanje: z.number().int().min(1).max(3650),
    maxDeseosPorDia: z.number().int().min(0).max(100),
    comisionMarketplacePct: z.number().min(0).max(50),
    niveles: z
      .array(
        z.object({
          nombre: z.string().min(1).max(40),
          desde: z.number().int().min(0),
          multiplicador: z.number().min(1).max(10),
        }),
      )
      .min(1),
  })
  .partial();

/** Config vigente: lo guardado en la base encima de los valores por defecto. */
export async function obtenerConfig(db: Tx | typeof prisma = prisma): Promise<ConfigNegocio> {
  const fila = await db.configuracion.findUnique({ where: { id: 1 } });
  const guardado = esquemaConfig.safeParse(fila?.datos ?? {});
  return { ...CONFIG_POR_DEFECTO, ...(guardado.success ? guardado.data : {}) };
}

export async function actualizarConfig(cambios: z.infer<typeof esquemaConfig>): Promise<ConfigNegocio> {
  const actual = await obtenerConfig();
  const nueva = { ...actual, ...cambios };
  const datos = nueva as unknown as Prisma.InputJsonValue;
  await prisma.configuracion.upsert({
    where: { id: 1 },
    create: { id: 1, datos },
    update: { datos },
  });
  return nueva;
}
