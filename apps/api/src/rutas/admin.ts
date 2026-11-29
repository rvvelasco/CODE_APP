import { ESTADOS_DESEO, PLANES, ROLES, TIPOS_PREMIO } from "@app/shared";
import { Prisma } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";
import { requiereRol, requiereSesion, type Entorno } from "../lib/contexto";
import { noEncontrado } from "../lib/errores";
import { prisma } from "../lib/prisma";
import { leerCuerpo } from "../lib/validar";
import { anularCanje, buscarCanje, premioDTO } from "../servicios/canjes";
import { actualizarConfig, esquemaConfig, obtenerConfig } from "../servicios/config";
import { cambiarEstadoDeseo } from "../servicios/deseos";
import { ajustar, resumen } from "../servicios/puntos";
import { usuarioDTO } from "./me";

// Endpoints del panel de administración (se van a usar desde una sección nueva
// del Code System). Todo queda en la tabla Auditoria.

const esquemaPremio = z.object({
  nombre: z.string().trim().min(1).max(120),
  descripcion: z.string().trim().max(1000).nullish(),
  costoPuntos: z.number().int().positive(),
  tipo: z.enum(TIPOS_PREMIO),
  valor: z.number().positive().nullish(),
  imagenUrl: z.url().nullish(),
  soloPremium: z.boolean().optional(),
  stock: z.number().int().min(0).nullish(),
  activo: z.boolean().optional(),
  orden: z.number().int().optional(),
});

async function auditar(usuarioId: string, accion: string, detalle: unknown) {
  await prisma.auditoria.create({
    data: { usuarioId, accion, detalle: detalle as Prisma.InputJsonValue },
  });
}

export const rutasAdmin = new Hono<Entorno>()
  .use(requiereSesion, requiereRol("ADMIN"))

  .get("/config", async (c) => c.json(await obtenerConfig()))
  .put("/config", async (c) => {
    const cambios = await leerCuerpo(c, esquemaConfig);
    const nueva = await actualizarConfig(cambios);
    await auditar(c.get("usuario").id, "config.actualizar", cambios);
    return c.json(nueva);
  })

  .get("/premios", async (c) => {
    const premios = await prisma.premio.findMany({ orderBy: [{ activo: "desc" }, { orden: "asc" }] });
    return c.json(premios.map((p) => ({ ...premioDTO(p), activo: p.activo, orden: p.orden })));
  })
  .post("/premios", async (c) => {
    const d = await leerCuerpo(c, esquemaPremio);
    const p = await prisma.premio.create({ data: d });
    await auditar(c.get("usuario").id, "premio.crear", { id: p.id, ...d });
    return c.json(premioDTO(p), 201);
  })
  .patch("/premios/:id", async (c) => {
    const d = await leerCuerpo(c, esquemaPremio.partial());
    const existe = await prisma.premio.findUnique({ where: { id: c.req.param("id") } });
    if (!existe) throw noEncontrado("Premio");
    const p = await prisma.premio.update({ where: { id: existe.id }, data: d });
    await auditar(c.get("usuario").id, "premio.editar", { id: p.id, ...d });
    return c.json(premioDTO(p));
  })

  .get("/canjes/:codigo", async (c) => c.json(await buscarCanje(c.req.param("codigo"))))
  .post("/canjes/:codigo/anular", async (c) => {
    await anularCanje(c.req.param("codigo"));
    await auditar(c.get("usuario").id, "canje.anular", { codigo: c.req.param("codigo") });
    return c.json({ ok: true });
  })

  .patch("/deseos/:id", async (c) => {
    const { estado } = await leerCuerpo(c, z.object({ estado: z.enum(ESTADOS_DESEO) }));
    await cambiarEstadoDeseo(c.req.param("id"), estado);
    await auditar(c.get("usuario").id, "deseo.estado", { id: c.req.param("id"), estado });
    return c.json({ ok: true });
  })

  .get("/usuarios", async (c) => {
    const q = c.req.query("q")?.trim();
    const usuarios = await prisma.usuario.findMany({
      where: q
        ? {
            OR: [
              { email: { contains: q.toLowerCase() } },
              { nombre: { contains: q, mode: "insensitive" } },
              { documento: { contains: q.replace(/\D/g, "") || q } },
            ],
          }
        : {},
      orderBy: { creadoEn: "desc" },
      take: 50,
    });
    return c.json(usuarios.map(usuarioDTO));
  })
  .get("/usuarios/:id/puntos", async (c) => c.json(await resumen(c.req.param("id"))))
  .patch("/usuarios/:id", async (c) => {
    const d = await leerCuerpo(
      c,
      z.object({ rol: z.enum(ROLES).optional(), plan: z.enum(PLANES).optional() }),
    );
    const existe = await prisma.usuario.findUnique({ where: { id: c.req.param("id") } });
    if (!existe) throw noEncontrado("Usuario");
    const u = await prisma.usuario.update({ where: { id: existe.id }, data: d });
    await auditar(c.get("usuario").id, "usuario.editar", { id: u.id, ...d });
    return c.json(usuarioDTO(u));
  })
  .post("/usuarios/:id/ajuste", async (c) => {
    const { puntos, motivo } = await leerCuerpo(
      c,
      z.object({ puntos: z.number().int(), motivo: z.string().trim().min(3).max(200) }),
    );
    const existe = await prisma.usuario.findUnique({ where: { id: c.req.param("id") } });
    if (!existe) throw noEncontrado("Usuario");
    await ajustar(existe.id, puntos, motivo);
    await auditar(c.get("usuario").id, "puntos.ajuste", { usuarioId: existe.id, puntos, motivo });
    return c.json(await resumen(existe.id));
  });
