import Decimal from "decimal.js";
import type { Plan } from "./enums";

/** Un nivel de fidelidad (Bronce, Plata, Oro…). */
export interface Nivel {
  nombre: string;
  /** Puntos ganados en los últimos 12 meses para alcanzarlo. */
  desde: number;
  /** Multiplicador sobre los puntos de cada compra. */
  multiplicador: number;
}

/**
 * Reglas de negocio configurables desde el panel de administración.
 * Los valores por defecto son SUPUESTOS hasta que el cliente decida
 * (ver docs/DECISIONES.md).
 */
export interface ConfigNegocio {
  /** Pesos de compra por cada punto. 1000 = 1 punto cada $1.000. */
  pesosPorPunto: number;
  /** Días que un punto queda "pendiente" antes de poder usarse. */
  diasPendiente: number;
  /** Meses hasta que vence un punto. 0 = no vencen. */
  mesesVencimiento: number;
  /** Multiplicador de puntos para cuentas pagas. */
  multiplicadorPremium: number;
  /** Si las compras en el local (POS del Code System) suman puntos. */
  puntosEnLocal: boolean;
  /**
   * Al registrarse, los pedidos web anteriores con su mail se vinculan; solo
   * suman puntos los de estos últimos días.
   */
  diasRetroactivos: number;
  /** Días que tiene el usuario para usar un canje antes de que venza. */
  diasValidezCanje: number;
  /** Máximo de sugerencias por usuario por día en la lista de deseos. */
  maxDeseosPorDia: number;
  /** Comisión del marketplace en % (Fase 3). */
  comisionMarketplacePct: number;
  niveles: Nivel[];
}

export const CONFIG_POR_DEFECTO: ConfigNegocio = {
  pesosPorPunto: 1000,
  diasPendiente: 14,
  mesesVencimiento: 12,
  multiplicadorPremium: 1.5,
  puntosEnLocal: true,
  diasRetroactivos: 90,
  diasValidezCanje: 30,
  maxDeseosPorDia: 5,
  comisionMarketplacePct: 5,
  niveles: [
    { nombre: "Bronce", desde: 0, multiplicador: 1 },
    { nombre: "Plata", desde: 300, multiplicador: 1.1 },
    { nombre: "Oro", desde: 1000, multiplicador: 1.25 },
  ],
};

/** Nivel que corresponde a una cantidad de puntos ganados en los últimos 12 meses. */
export function nivelPara(puntosUltimoAnio: number, niveles: Nivel[]): Nivel {
  const ordenados = [...niveles].sort((a, b) => a.desde - b.desde);
  let actual = ordenados[0] ?? { nombre: "Bronce", desde: 0, multiplicador: 1 };
  for (const n of ordenados) if (puntosUltimoAnio >= n.desde) actual = n;
  return actual;
}

/** Próximo nivel y cuántos puntos faltan para llegar (null si ya está en el máximo). */
export function proximoNivel(
  puntosUltimoAnio: number,
  niveles: Nivel[],
): { nivel: Nivel; faltan: number } | null {
  const siguiente = [...niveles]
    .sort((a, b) => a.desde - b.desde)
    .find((n) => n.desde > puntosUltimoAnio);
  return siguiente ? { nivel: siguiente, faltan: siguiente.desde - puntosUltimoAnio } : null;
}

/**
 * Puntos que genera una compra. Se redondea siempre hacia abajo: nunca se
 * regala una fracción de punto.
 */
export function calcularPuntos(
  totalPesos: Decimal.Value,
  opciones: { config: ConfigNegocio; plan: Plan; nivel?: Nivel },
): number {
  const total = new Decimal(totalPesos);
  if (!total.isFinite() || total.lte(0)) return 0;
  const { config, plan, nivel } = opciones;
  if (config.pesosPorPunto <= 0) return 0;
  const multPlan = plan === "PREMIUM" ? config.multiplicadorPremium : 1;
  const multNivel = nivel?.multiplicador ?? 1;
  return total
    .div(config.pesosPorPunto)
    .mul(multPlan)
    .mul(multNivel)
    .floor()
    .toNumber();
}

/** Fecha desde la que unos puntos acreditados en `fecha` pasan a estar disponibles. */
export function fechaDisponible(fecha: Date, config: ConfigNegocio): Date {
  const d = new Date(fecha);
  d.setUTCDate(d.getUTCDate() + Math.max(0, config.diasPendiente));
  return d;
}

/** Fecha de vencimiento de puntos acreditados en `fecha` (null si no vencen). */
export function fechaVencimiento(fecha: Date, config: ConfigNegocio): Date | null {
  if (!config.mesesVencimiento || config.mesesVencimiento <= 0) return null;
  const d = new Date(fecha);
  d.setUTCMonth(d.getUTCMonth() + config.mesesVencimiento);
  return d;
}
