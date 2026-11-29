// Valores "enum" centralizados. En la base se guardan como String (igual que en
// el Code System) para poder sumar valores sin migraciones de tipo.

export const ROLES = ["USUARIO", "MODERADOR", "ADMIN"] as const;
export type Rol = (typeof ROLES)[number];

/** Plan de la cuenta: gratis o paga (suscripción). */
export const PLANES = ["GRATIS", "PREMIUM"] as const;
export type Plan = (typeof PLANES)[number];

/** De dónde salen los puntos. */
export const ORIGENES_PUNTOS = ["WEB", "LOCAL", "AJUSTE", "BIENVENIDA", "REFERIDO"] as const;
export type OrigenPuntos = (typeof ORIGENES_PUNTOS)[number];

/** Tipo de cada renglón del historial de puntos que ve el usuario. */
export const TIPOS_MOVIMIENTO = [
  "ACREDITACION", // entran puntos (pendientes hasta disponibleDesde)
  "REVERSION", // se cancela la compra que los generó
  "CANJE", // se usan para un premio
  "DEVOLUCION_CANJE", // se anula un canje y vuelven
  "VENCIMIENTO", // vencen por antigüedad
  "AJUSTE", // corrección manual del admin
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const TIPOS_PREMIO = [
  "CUPON_PORCENTAJE", // valor = % de descuento
  "CUPON_MONTO", // valor = $ de descuento
  "PRODUCTO", // un producto gratis (se retira o va en el próximo pedido)
  "CURSO", // acceso a un curso (Fase 2)
] as const;
export type TipoPremio = (typeof TIPOS_PREMIO)[number];

export const ESTADOS_CANJE = ["EMITIDO", "USADO", "ANULADO", "VENCIDO"] as const;
export type EstadoCanje = (typeof ESTADOS_CANJE)[number];

export const ESTADOS_DESEO = ["NUEVO", "EVALUANDO", "CONSEGUIDO", "DESCARTADO"] as const;
export type EstadoDeseo = (typeof ESTADOS_DESEO)[number];

/** Estado del pedido tal como lo ve el cliente en la app. */
export const ESTADOS_PEDIDO = [
  "PAGO_PENDIENTE",
  "PAGADO",
  "DESPACHADO",
  "ENTREGADO",
  "CANCELADO",
] as const;
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export const ETIQUETA_ESTADO_PEDIDO: Record<EstadoPedido, string> = {
  PAGO_PENDIENTE: "Pago pendiente",
  PAGADO: "Pagado, en preparación",
  DESPACHADO: "Despachado",
  ENTREGADO: "Entregado",
  CANCELADO: "Cancelado",
};

export const ETIQUETA_ESTADO_DESEO: Record<EstadoDeseo, string> = {
  NUEVO: "Nuevo",
  EVALUANDO: "Lo estamos evaluando",
  CONSEGUIDO: "Llegó",
  DESCARTADO: "Por ahora no",
};

/** Eventos que el Code System le manda a la API (ver docs/INTEGRACION-CODE-SYSTEM.md). */
export const TIPOS_EVENTO_CODE_SYSTEM = [
  "pedido.actualizado", // alta o cambio de un pedido web (pago, envío, cancelación)
  "venta_local.registrada", // venta del POS de un local
  "venta_local.anulada", // nota de crédito / anulación de una venta del local
] as const;
export type TipoEventoCodeSystem = (typeof TIPOS_EVENTO_CODE_SYSTEM)[number];

export function esValor<T extends readonly string[]>(lista: T, v: unknown): v is T[number] {
  return typeof v === "string" && (lista as readonly string[]).includes(v);
}
