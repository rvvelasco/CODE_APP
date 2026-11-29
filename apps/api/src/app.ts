import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { ErrorApp } from "./lib/errores";
import { prisma } from "./lib/prisma";
import { rutasAdmin } from "./rutas/admin";
import { rutasAuth } from "./rutas/auth";
import { rutasDeseos } from "./rutas/deseos";
import { rutasIntegraciones } from "./rutas/integraciones";
import { rutasMe } from "./rutas/me";
import { rutasPremios } from "./rutas/premios";

export function crearApp() {
  const app = new Hono();
  if (process.env.NODE_ENV !== "test") app.use(logger());

  app.get("/salud", async (c) => {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ ok: true });
  });

  app.route("/auth", rutasAuth);
  app.route("/me", rutasMe);
  app.route("/premios", rutasPremios);
  app.route("/deseos", rutasDeseos);
  app.route("/admin", rutasAdmin);
  app.route("/integraciones", rutasIntegraciones);

  app.notFound((c) => c.json({ error: { codigo: "NO_ENCONTRADO", mensaje: "Ruta inexistente" } }, 404));

  app.onError((err, c) => {
    if (err instanceof ErrorApp) {
      return c.json({ error: { codigo: err.codigo, mensaje: err.message } }, err.status);
    }
    if (err instanceof HTTPException) {
      return c.json({ error: { codigo: "HTTP", mensaje: err.message } }, err.status);
    }
    console.error(err);
    return c.json({ error: { codigo: "ERROR_INTERNO", mensaje: "Algo salió mal. Probá de nuevo." } }, 500);
  });

  return app;
}
