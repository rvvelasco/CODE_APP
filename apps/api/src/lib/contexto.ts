import type { Usuario } from "@prisma/client";
import { createMiddleware } from "hono/factory";
import { usuarioDeToken } from "../servicios/auth";
import { noAutorizado, prohibido } from "./errores";

export type Entorno = { Variables: { usuario: Usuario; token: string } };

/** Exige `Authorization: Bearer <token>` de una sesión vigente. */
export const requiereSesion = createMiddleware<Entorno>(async (c, next) => {
  const cabecera = c.req.header("Authorization") ?? "";
  const token = cabecera.startsWith("Bearer ") ? cabecera.slice(7).trim() : "";
  if (!token) throw noAutorizado();
  const usuario = await usuarioDeToken(token);
  if (!usuario) throw noAutorizado();
  c.set("usuario", usuario);
  c.set("token", token);
  await next();
});

/** Exige uno de los roles indicados (usar después de requiereSesion). */
export const requiereRol = (...roles: string[]) =>
  createMiddleware<Entorno>(async (c, next) => {
    if (!roles.includes(c.get("usuario").rol)) throw prohibido();
    await next();
  });
