import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export function sha256(texto: string): string {
  return createHash("sha256").update(texto).digest("hex");
}

/** Token opaco para sesiones (se guarda solo su hash). */
export function tokenAleatorio(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Código numérico de login, con ceros a la izquierda. */
export function codigoNumerico(digitos = 6): string {
  return String(randomInt(0, 10 ** digitos)).padStart(digitos, "0");
}

// Sin 0/O ni 1/I/L: se dictan o se tipean a mano en la caja.
const ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Código legible para canjes y QR (ej. "K7M2-QX9P"). */
export function codigoLegible(largo = 8): string {
  let s = "";
  for (let i = 0; i < largo; i++) s += ALFABETO[randomInt(0, ALFABETO.length)];
  return largo === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : s;
}

export function hmacHex(secreto: string, mensaje: string): string {
  return createHmac("sha256", secreto).update(mensaje).digest("hex");
}

/** Compara dos firmas hex sin filtrar información por el tiempo de respuesta. */
export function firmasIguales(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}
