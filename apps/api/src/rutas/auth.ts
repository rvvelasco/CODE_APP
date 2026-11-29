import { Hono } from "hono";
import { z } from "zod";
import { requiereSesion, type Entorno } from "../lib/contexto";
import { leerCuerpo, normalizarEmail } from "../lib/validar";
import { cerrarSesion, solicitarCodigo, verificarCodigo } from "../servicios/auth";
import { usuarioDTO } from "./me";

const esquemaEmail = z.object({ email: z.email().max(200) });
const esquemaVerificar = z.object({
  email: z.email().max(200),
  codigo: z.string().regex(/^\d{6}$/, "tiene que tener 6 dígitos"),
});

export const rutasAuth = new Hono<Entorno>()
  .post("/codigo", async (c) => {
    const { email } = await leerCuerpo(c, esquemaEmail);
    await solicitarCodigo(normalizarEmail(email)!);
    return c.json({ ok: true });
  })
  .post("/verificar", async (c) => {
    const { email, codigo } = await leerCuerpo(c, esquemaVerificar);
    const r = await verificarCodigo(normalizarEmail(email)!, codigo);
    return c.json({ token: r.token, usuario: usuarioDTO(r.usuario), nuevo: r.nuevo });
  })
  .post("/salir", requiereSesion, async (c) => {
    await cerrarSesion(c.get("token"));
    return c.json({ ok: true });
  });
