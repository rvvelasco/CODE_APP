import { env } from "../env";
import { prisma } from "./prisma";

// Notificaciones push por Expo. En modo CONSOLE solo se loguean.

export interface Notificacion {
  titulo: string;
  cuerpo: string;
  datos?: Record<string, string>;
}

export async function enviarPush(usuarioIds: string[], n: Notificacion): Promise<void> {
  if (usuarioIds.length === 0) return;
  const dispositivos = await prisma.dispositivo.findMany({
    where: { usuarioId: { in: usuarioIds } },
    select: { expoPushToken: true },
  });
  if (dispositivos.length === 0) return;

  if (env.pushMode === "CONSOLE") {
    if (process.env.NODE_ENV !== "test")
      console.log(`[push] ${n.titulo} — ${n.cuerpo} (${dispositivos.length} dispositivos)`);
    return;
  }

  // Expo acepta hasta 100 mensajes por llamada.
  for (let i = 0; i < dispositivos.length; i += 100) {
    const lote = dispositivos.slice(i, i + 100).map((d) => ({
      to: d.expoPushToken,
      title: n.titulo,
      body: n.cuerpo,
      data: n.datos ?? {},
    }));
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(lote),
    });
    if (!res.ok) console.error(`[push] Expo respondió ${res.status}`);
  }
}

/** Dispara un push sin frenar la respuesta; los errores solo se loguean. */
export function notificar(usuarioIds: string[], n: Notificacion): void {
  enviarPush(usuarioIds, n).catch((e) => console.error("[push] error:", e));
}
