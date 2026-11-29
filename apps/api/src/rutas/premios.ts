import { Hono } from "hono";
import { requiereSesion, type Entorno } from "../lib/contexto";
import { canjear, premiosActivos } from "../servicios/canjes";

export const rutasPremios = new Hono<Entorno>()
  .use(requiereSesion)
  .get("/", async (c) => c.json(await premiosActivos()))
  .post("/:id/canjear", async (c) => c.json(await canjear(c.get("usuario").id, c.req.param("id")), 201));
