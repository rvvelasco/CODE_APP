import type { ContentfulStatusCode } from "hono/utils/http-status";

/** Error esperado: se responde con su status y un mensaje en español para la app. */
export class ErrorApp extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const noEncontrado = (que = "Recurso") =>
  new ErrorApp(404, "NO_ENCONTRADO", `${que} no encontrado`);
export const noAutorizado = () =>
  new ErrorApp(401, "NO_AUTORIZADO", "Tenés que iniciar sesión");
export const prohibido = () =>
  new ErrorApp(403, "PROHIBIDO", "No tenés permiso para hacer esto");
