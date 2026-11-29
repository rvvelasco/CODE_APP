import type { ErrorApi } from '@app/shared';

/**
 * URL de la API. En desarrollo, con el teléfono en la misma red Wi-Fi que la
 * computadora, usar la IP local de la computadora (ej. http://192.168.0.10:3000),
 * no "localhost". Se configura en apps/mobile/.env (ver .env.example).
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** Error con el mensaje en español que devuelve la API, listo para mostrar. */
export class ErrorDeApi extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

let tokenActual: string | null = null;
let alExpirarSesion: (() => void) | null = null;

export function configurarSesion(token: string | null, onExpira?: () => void) {
  tokenActual = token;
  if (onExpira) alExpirarSesion = onExpira;
}

export async function llamar<T>(
  ruta: string,
  opciones: { metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; cuerpo?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(opciones.cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(tokenActual ? { Authorization: `Bearer ${tokenActual}` } : {}),
      },
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new ErrorDeApi(0, 'SIN_CONEXION', 'No hay conexión. Revisá tu internet y probá de nuevo.');
  }
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : null;
  if (!res.ok) {
    const e = (json as ErrorApi | null)?.error;
    if (res.status === 401 && tokenActual) alExpirarSesion?.();
    throw new ErrorDeApi(res.status, e?.codigo ?? 'ERROR', e?.mensaje ?? 'Algo salió mal. Probá de nuevo.');
  }
  return json as T;
}

export function mensajeDeError(e: unknown): string {
  return e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.';
}
