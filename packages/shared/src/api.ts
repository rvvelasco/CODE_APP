// Contrato de la API: lo que devuelve cada endpoint. La app mobile lo usa para
// tipar las respuestas, así un cambio en la API rompe el typecheck de la app.

import type {
  EstadoCanje,
  EstadoDeseo,
  EstadoPedido,
  Plan,
  Rol,
  TipoMovimiento,
  TipoPremio,
} from "./enums";

export interface ErrorApi {
  error: { codigo: string; mensaje: string };
}

export interface UsuarioDTO {
  id: string;
  email: string;
  nombre: string | null;
  documento: string | null;
  plan: Plan;
  rol: Rol;
  /** Token corto para el QR que escanea el cajero en el local. */
  codigoQr: string;
  creadoEn: string;
}

export interface SesionDTO {
  token: string;
  usuario: UsuarioDTO;
}

export interface ResumenPuntosDTO {
  disponibles: number;
  pendientes: number;
  /** Puntos que se deben por compras canceladas después de usarlos. */
  deuda: number;
  proximoVencimiento: { puntos: number; fecha: string } | null;
  puntosUltimoAnio: number;
  nivel: { nombre: string; multiplicador: number };
  proximoNivel: { nombre: string; faltan: number } | null;
}

export interface MovimientoDTO {
  id: string;
  tipo: TipoMovimiento;
  puntos: number;
  descripcion: string;
  fecha: string;
  /** Solo en acreditaciones: desde cuándo se pueden usar. */
  disponibleDesde: string | null;
}

export interface PremioDTO {
  id: string;
  nombre: string;
  descripcion: string | null;
  costoPuntos: number;
  tipo: TipoPremio;
  /** % o $ según el tipo, como texto decimal. */
  valor: string | null;
  imagenUrl: string | null;
  soloPremium: boolean;
  stock: number | null;
}

export interface CanjeDTO {
  id: string;
  codigo: string;
  premio: { id: string; nombre: string; tipo: TipoPremio };
  puntos: number;
  estado: EstadoCanje;
  venceEn: string;
  creadoEn: string;
}

export interface PedidoDTO {
  id: string;
  numero: number | null;
  fecha: string;
  total: string;
  estado: EstadoPedido;
  etiquetaEstado: string;
  despachadoEn: string | null;
  urlSeguimiento: string | null;
  /** Puntos que generó (null si todavía no generó o no corresponde). */
  puntos: number | null;
}

export interface DeseoDTO {
  id: string;
  titulo: string;
  descripcion: string | null;
  urlReferencia: string | null;
  estado: EstadoDeseo;
  etiquetaEstado: string;
  votos: number;
  votadoPorMi: boolean;
  esMio: boolean;
  creadoEn: string;
}
