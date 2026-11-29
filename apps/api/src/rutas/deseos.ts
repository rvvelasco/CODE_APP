import { Hono } from "hono";
import { z } from "zod";
import { requiereSesion, type Entorno } from "../lib/contexto";
import { leerCuerpo } from "../lib/validar";
import { crearDeseo, listarDeseos, votar } from "../servicios/deseos";

const esquemaDeseo = z.object({
  titulo: z.string().trim().min(3).max(120),
  descripcion: z.string().trim().max(1000).nullish(),
  urlReferencia: z.url().max(500).nullish(),
});

export const rutasDeseos = new Hono<Entorno>()
  .use(requiereSesion)
  .get("/", async (c) => {
    const orden = c.req.query("orden") === "recientes" ? "recientes" : "votos";
    return c.json(await listarDeseos(c.get("usuario").id, orden));
  })
  .post("/", async (c) => {
    const datos = await leerCuerpo(c, esquemaDeseo);
    return c.json(await crearDeseo(c.get("usuario").id, datos), 201);
  })
  .post("/:id/voto", async (c) => c.json(await votar(c.get("usuario").id, c.req.param("id"), true)))
  .delete("/:id/voto", async (c) => c.json(await votar(c.get("usuario").id, c.req.param("id"), false)));
