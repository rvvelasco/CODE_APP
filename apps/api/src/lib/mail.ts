import { env } from "../env";

// Capa de mail enchufable (como la de ARCA en el Code System):
// CONSOLE imprime en el log (desarrollo y pruebas), RESEND envía de verdad.

/** Último código enviado en modo CONSOLE, para las pruebas automáticas. */
export const ultimoCodigoConsola = new Map<string, string>();

export async function enviarCodigoLogin(email: string, codigo: string): Promise<void> {
  if (env.mailMode === "CONSOLE") {
    ultimoCodigoConsola.set(email, codigo);
    if (process.env.NODE_ENV !== "test") console.log(`[mail] Código para ${email}: ${codigo}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.mailFrom,
      to: email,
      subject: `Tu código para entrar: ${codigo}`,
      text: `Tu código es ${codigo}. Vence en 10 minutos.\n\nSi no lo pediste, ignorá este mail.`,
    }),
  });
  if (!res.ok) throw new Error(`Resend respondió ${res.status}: ${await res.text()}`);
}
