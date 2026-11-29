const fechaCorta = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const entero = new Intl.NumberFormat('es-AR');

export const formatoFecha = (iso: string) => fechaCorta.format(new Date(iso));
export const formatoPesos = (valor: string | number) => pesos.format(Number(valor));
export const formatoPuntos = (n: number) => `${entero.format(n)} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`;
export const formatoNumero = (n: number) => entero.format(n);

/** "+45" / "-100" para el historial. */
export const conSigno = (n: number) => (n > 0 ? `+${entero.format(n)}` : entero.format(n));
