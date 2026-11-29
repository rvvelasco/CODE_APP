import type { MovimientoDTO } from '@app/shared';
import { useState } from 'react';

import { FilaMovimiento } from '@/components/fila-movimiento';
import { Boton, Cargando, MensajeError, Pantalla, Tarjeta, Vacio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { llamar, mensajeDeError } from '@/lib/api';
import { useDatos } from '@/lib/usar-datos';

const PAGINA = 30;

export default function Movimientos() {
  const [masCargando, setMasCargando] = useState(false);
  const [fin, setFin] = useState(false);
  const { datos, setDatos, error, cargando, recargando, recargar } = useDatos(async () => {
    const primeros = await llamar<MovimientoDTO[]>(`/me/puntos/movimientos?limite=${PAGINA}`);
    setFin(primeros.length < PAGINA);
    return primeros;
  });

  async function cargarMas() {
    if (!datos?.length) return;
    setMasCargando(true);
    try {
      const antes = encodeURIComponent(datos[datos.length - 1]!.fecha);
      const mas = await llamar<MovimientoDTO[]>(`/me/puntos/movimientos?limite=${PAGINA}&antesDe=${antes}`);
      setDatos([...datos, ...mas]);
      setFin(mas.length < PAGINA);
    } catch (e) {
      alert(mensajeDeError(e));
    } finally {
      setMasCargando(false);
    }
  }

  return (
    <Pantalla sinBordeSuperior recargando={recargando} onRecargar={recargar}>
      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}
      {datos && datos.length === 0 ? <Vacio titulo="Todavía no hay movimientos" /> : null}
      {datos && datos.length > 0 ? (
        <Tarjeta style={{ gap: 0, paddingVertical: Spacing.one }}>
          {datos.map((m, i) => (
            <FilaMovimiento key={m.id} movimiento={m} ultimo={i === datos.length - 1} />
          ))}
        </Tarjeta>
      ) : null}
      {datos && !fin ? (
        <Boton titulo="Ver más" variante="secundario" onPress={cargarMas} cargando={masCargando} />
      ) : null}
    </Pantalla>
  );
}
