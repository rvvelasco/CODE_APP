import { crearApp } from "../src/app";
import { firmar } from "../src/lib/firma";
import { ultimoCodigoConsola } from "../src/lib/mail";
import { prisma } from "../src/lib/prisma";

export const app = crearApp();
const SECRETO = "secreto-code-system-test";

/** Vacía todas las tablas entre pruebas. */
export async function limpiarBase() {
  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const lista = tablas.map((t) => `"public"."${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${lista} CASCADE`);
}

type Opciones = { token?: string; cuerpo?: unknown };

/** Llamada a la API como lo haría la app. */
export async function api(metodo: string, ruta: string, op: Opciones = {}) {
  const res = await app.request(ruta, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(op.token ? { Authorization: `Bearer ${op.token}` } : {}),
    },
    body: op.cuerpo === undefined ? undefined : JSON.stringify(op.cuerpo),
  });
  const texto = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json: any = texto ? JSON.parse(texto) : null;
  return { status: res.status, json };
}

/** Llamada firmada como lo haría el Code System. */
export async function codeSystem(metodo: string, ruta: string, cuerpo?: unknown, ts = Math.floor(Date.now() / 1000)) {
  const texto = cuerpo === undefined ? "" : JSON.stringify(cuerpo);
  const res = await app.request(ruta, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      "X-Timestamp": String(ts),
      "X-Firma": firmar(SECRETO, ts, metodo, ruta, texto),
    },
    body: texto || undefined,
  });
  const t = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json: any = t ? JSON.parse(t) : null;
  return { status: res.status, json };
}

/** Login completo por código de mail. Devuelve el token. */
export async function login(email: string): Promise<string> {
  const pedir = await api("POST", "/auth/codigo", { cuerpo: { email } });
  if (pedir.status !== 200) throw new Error(`pedir código: ${pedir.status}`);
  const codigo = ultimoCodigoConsola.get(email.toLowerCase())!;
  const r = await api("POST", "/auth/verificar", { cuerpo: { email, codigo } });
  if (r.status !== 200) throw new Error(`verificar: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json.token as string;
}

let secuencia = 0;
export function eventoPedido(datos: Record<string, unknown>) {
  return {
    id: `evt-${Date.now()}-${++secuencia}`,
    tipo: "pedido.actualizado",
    datos: { fecha: new Date().toISOString(), ...datos },
  };
}

export function eventoVentaLocal(datos: Record<string, unknown>, tipo = "venta_local.registrada") {
  return {
    id: `evt-${Date.now()}-${++secuencia}`,
    tipo,
    datos: { fecha: new Date().toISOString(), ...datos },
  };
}

/** Pone los puntos disponibles al instante (sin días de espera). */
export async function sinEspera(tokenAdmin: string) {
  const r = await api("PUT", "/admin/config", { token: tokenAdmin, cuerpo: { diasPendiente: 0 } });
  if (r.status !== 200) throw new Error(`config: ${r.status}`);
}
