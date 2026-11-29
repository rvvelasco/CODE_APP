import type { Plan, Rol, UsuarioDTO } from "@app/shared";
import { Prisma, type Usuario } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";
import { requiereSesion, type Entorno } from "../lib/contexto";
import { ErrorApp } from "../lib/errores";
import { prisma } from "../lib/prisma";
import { leerCuerpo, normalizarDocumento } from "../lib/validar";
import { eliminarCuenta } from "../servicios/auth";
import { canjesDeUsuario } from "../servicios/canjes";
import { pedidosDeUsuario } from "../servicios/pedidos";
import { historial, resumen } from "../servicios/puntos";

export function usuarioDTO(u: Usuario): UsuarioDTO {
  return {
    id: u.id,
    email: u.email,
    nombre: u.nombre,
    documento: u.documento,
    plan: u.plan as Plan,
    rol: u.rol as Rol,
    codigoQr: u.codigoQr,
    creadoEn: u.creadoEn.toISOString(),
  };
}

const esquemaPerfil = z.object({
  nombre: z.string().trim().min(1).max(100).nullish(),
  documento: z.string().max(20).nullish(),
  telefono: z.string().trim().max(30).nullish(),
  aceptaMarketing: z.boolean().optional(),
});

const esquemaDispositivo = z.object({
  token: z.string().min(10).max(300),
  plataforma: z.enum(["ios", "android", "web"]).optional(),
});

export const rutasMe = new Hono<Entorno>()
  .use(requiereSesion)
  .get("/", (c) => c.json(usuarioDTO(c.get("usuario"))))
  .patch("/", async (c) => {
    const datos = await leerCuerpo(c, esquemaPerfil);
    const documento =
      datos.documento === undefined ? undefined : normalizarDocumento(datos.documento);
    if (datos.documento && !documento) {
      throw new ErrorApp(400, "DOCUMENTO_INVALIDO", "El documento no es válido");
    }
    try {
      const u = await prisma.usuario.update({
        where: { id: c.get("usuario").id },
        data: {
          nombre: datos.nombre,
          documento,
          telefono: datos.telefono,
          aceptaMarketing: datos.aceptaMarketing,
        },
      });
      return c.json(usuarioDTO(u));
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ErrorApp(409, "DOCUMENTO_EN_USO", "Ese documento ya está en otra cuenta. Escribinos si es tuyo.");
      }
      throw e;
    }
  })
  .delete("/", async (c) => {
    await eliminarCuenta(c.get("usuario").id);
    return c.json({ ok: true });
  })
  .post("/dispositivos", async (c) => {
    const { token, plataforma } = await leerCuerpo(c, esquemaDispositivo);
    await prisma.dispositivo.upsert({
      where: { expoPushToken: token },
      create: { expoPushToken: token, plataforma, usuarioId: c.get("usuario").id },
      update: { usuarioId: c.get("usuario").id, plataforma },
    });
    return c.json({ ok: true });
  })
  .get("/puntos", async (c) => c.json(await resumen(c.get("usuario").id)))
  .get("/puntos/movimientos", async (c) =>
    c.json(
      await historial(c.get("usuario").id, {
        limite: Number(c.req.query("limite") ?? 30),
        antesDe: c.req.query("antesDe"),
      }),
    ),
  )
  .get("/canjes", async (c) => c.json(await canjesDeUsuario(c.get("usuario").id)))
  .get("/pedidos", async (c) => c.json(await pedidosDeUsuario(c.get("usuario").id)));
