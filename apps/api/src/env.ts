// Variables de entorno, leídas una sola vez y validadas al arrancar.

function leer(nombre: string, porDefecto?: string): string {
  const v = process.env[nombre];
  if (v !== undefined && v !== "") return v;
  if (porDefecto !== undefined) return porDefecto;
  throw new Error(`Falta la variable de entorno ${nombre}`);
}

const produccion = process.env.NODE_ENV === "production";

export const env = {
  produccion,
  puerto: Number(leer("PORT", "3000")),
  // En producción los secretos son obligatorios; en desarrollo hay valores de prueba.
  authSecret: leer("AUTH_SECRET", produccion ? undefined : "secreto-de-desarrollo"),
  codeSystemSecret: leer(
    "CODE_SYSTEM_SECRET",
    produccion ? undefined : "secreto-code-system-desarrollo",
  ),
  adminEmails: leer("ADMIN_EMAILS", "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  mailMode: leer("MAIL_MODE", "CONSOLE") as "CONSOLE" | "RESEND",
  resendApiKey: leer("RESEND_API_KEY", ""),
  mailFrom: leer("MAIL_FROM", "Fidelizacion <no-responder@ejemplo.com>"),
  pushMode: leer("PUSH_MODE", "CONSOLE") as "CONSOLE" | "EXPO",
  // Orígenes web permitidos (panel de admin, versión web de la app). La app
  // nativa no necesita CORS. En desarrollo se permite todo.
  corsOrigenes: leer("CORS_ORIGENES", produccion ? "" : "*")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
};
