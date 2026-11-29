import type { Context } from "hono";
import { z } from "zod";
import { ErrorApp } from "./errores";

/** Lee y valida el cuerpo JSON. Si no cumple el esquema, responde 400 con el detalle. */
export async function leerCuerpo<T extends z.ZodType>(c: Context, esquema: T): Promise<z.infer<T>> {
  let crudo: unknown;
  try {
    crudo = await c.req.json();
  } catch {
    throw new ErrorApp(400, "JSON_INVALIDO", "El cuerpo de la solicitud no es JSON válido");
  }
  return validar(esquema, crudo);
}

export function validar<T extends z.ZodType>(esquema: T, valor: unknown): z.infer<T> {
  const r = esquema.safeParse(valor);
  if (!r.success) {
    const primero = r.error.issues[0];
    const campo = primero?.path.join(".") || "datos";
    throw new ErrorApp(400, "DATOS_INVALIDOS", `${campo}: ${primero?.message ?? "inválido"}`);
  }
  return r.data;
}

/** Normaliza un documento argentino: solo dígitos. */
export function normalizarDocumento(doc: string | null | undefined): string | null {
  if (!doc) return null;
  const digitos = doc.replace(/\D/g, "");
  return digitos.length >= 6 ? digitos : null;
}

export function normalizarEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const e = email.trim().toLowerCase();
  return e.includes("@") ? e : null;
}
