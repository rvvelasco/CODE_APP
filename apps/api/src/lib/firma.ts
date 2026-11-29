import { createMiddleware } from "hono/factory";
import { env } from "../env";
import { firmasIguales, hmacHex } from "./cripto";
import { ErrorApp } from "./errores";

// Autenticación de las llamadas del Code System (servidor a servidor).
//
//   X-Timestamp: segundos Unix del momento del envío
//   X-Firma:     HMAC-SHA256 en hex de `${timestamp}.${MÉTODO}.${ruta}.${cuerpo}`
//                con el secreto compartido CODE_SYSTEM_SECRET.
//
// La ventana de 5 minutos impide reenviar una llamada capturada más tarde.

const VENTANA_SEGUNDOS = 5 * 60;

export function firmar(secreto: string, ts: number, metodo: string, ruta: string, cuerpo: string): string {
  return hmacHex(secreto, `${ts}.${metodo.toUpperCase()}.${ruta}.${cuerpo}`);
}

export type EntornoFirmado = { Variables: { cuerpoCrudo: string } };

export const requiereFirmaCodeSystem = createMiddleware<EntornoFirmado>(async (c, next) => {
  const ts = Number(c.req.header("X-Timestamp"));
  const firma = c.req.header("X-Firma") ?? "";
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > VENTANA_SEGUNDOS) {
    throw new ErrorApp(401, "FIRMA_VENCIDA", "Timestamp ausente o fuera de la ventana permitida");
  }
  const cuerpo = await c.req.text();
  const esperada = firmar(env.codeSystemSecret, ts, c.req.method, c.req.path, cuerpo);
  if (!firmasIguales(firma, esperada)) {
    throw new ErrorApp(401, "FIRMA_INVALIDA", "Firma inválida");
  }
  c.set("cuerpoCrudo", cuerpo);
  await next();
});
