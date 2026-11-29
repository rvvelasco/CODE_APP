import { serve } from "@hono/node-server";
import { crearApp } from "./app";
import { env } from "./env";

const app = crearApp();
serve({ fetch: app.fetch, port: env.puerto, hostname: "0.0.0.0" }, (info) => {
  console.log(`API escuchando en http://localhost:${info.port}`);
});
