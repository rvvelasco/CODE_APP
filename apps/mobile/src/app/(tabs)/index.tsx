import type { MovimientoDTO, ResumenPuntosDTO } from '@app/shared';
import { router } from 'expo-router';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Cargando, MensajeError, Pantalla, Seccion, Tarjeta, Titulo, estilos } from '@/components/ui';
import { FilaMovimiento } from '@/components/fila-movimiento';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { llamar } from '@/lib/api';
import { formatoFecha, formatoNumero, formatoPuntos } from '@/lib/formato';
import { useUsuario } from '@/lib/sesion';
import { useDatos } from '@/lib/usar-datos';

export default function Inicio() {
  const usuario = useUsuario();
  const tema = useTheme();
  const { datos, error, cargando, recargando, recargar } = useDatos(async () => {
    const [resumen, movimientos] = await Promise.all([
      llamar<ResumenPuntosDTO>('/me/puntos'),
      llamar<MovimientoDTO[]>('/me/puntos/movimientos?limite=5'),
    ]);
    return { resumen, movimientos };
  });

  const nombre = usuario.nombre?.split(' ')[0];

  return (
    <Pantalla recargando={recargando} onRecargar={recargar}>
      <Titulo detalle={usuario.plan === 'PREMIUM' ? 'Cuenta con suscripción' : undefined}>
        {nombre ? `Hola, ${nombre}` : 'Hola'}
      </Titulo>

      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}

      {datos ? (
        <>
          <Tarjeta destacada style={{ gap: Spacing.two, padding: Spacing.four }}>
            <ThemedText type="small" themeColor="textSecondary">
              Puntos disponibles
            </ThemedText>
            <ThemedText style={{ fontSize: 48, lineHeight: 54, fontWeight: 700, color: tema.acento }}>
              {formatoNumero(datos.resumen.disponibles)}
            </ThemedText>
            {datos.resumen.pendientes > 0 ? (
              <ThemedText type="small">
                + {formatoPuntos(datos.resumen.pendientes)} pendientes (se liberan unos días después de la compra)
              </ThemedText>
            ) : null}
            {datos.resumen.deuda > 0 ? (
              <ThemedText type="small" themeColor="alerta">
                Tenés {formatoPuntos(datos.resumen.deuda)} a descontar por una compra cancelada.
              </ThemedText>
            ) : null}
            {datos.resumen.proximoVencimiento ? (
              <ThemedText type="small" themeColor="textSecondary">
                {formatoPuntos(datos.resumen.proximoVencimiento.puntos)} vencen el{' '}
                {formatoFecha(datos.resumen.proximoVencimiento.fecha)}
              </ThemedText>
            ) : null}
          </Tarjeta>

          <Boton titulo="Mostrar mi QR para el local" onPress={() => router.push('/qr')} />

          <Tarjeta style={{ gap: Spacing.two }}>
            <View style={estilos.filaEntre}>
              <ThemedText type="smallBold">Nivel {datos.resumen.nivel.nombre}</ThemedText>
              {datos.resumen.nivel.multiplicador > 1 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  x{datos.resumen.nivel.multiplicador} en cada compra
                </ThemedText>
              ) : null}
            </View>
            {datos.resumen.proximoNivel ? (
              <>
                <BarraProgreso
                  valor={datos.resumen.puntosUltimoAnio}
                  total={datos.resumen.puntosUltimoAnio + datos.resumen.proximoNivel.faltan}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Te faltan {formatoPuntos(datos.resumen.proximoNivel.faltan)} para {datos.resumen.proximoNivel.nombre}.
                  Cuentan los puntos ganados en los últimos 12 meses.
                </ThemedText>
              </>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Estás en el nivel más alto.
              </ThemedText>
            )}
          </Tarjeta>

          <Seccion
            titulo="Últimos movimientos"
            accion={<Boton titulo="Ver todo" variante="texto" onPress={() => router.push('/movimientos')} />}>
            {datos.movimientos.length === 0 ? (
              <ThemedText themeColor="textSecondary">
                Todavía no tenés movimientos. Tus compras en la web y en el local suman puntos.
              </ThemedText>
            ) : (
              <Tarjeta style={{ gap: 0, paddingVertical: Spacing.one }}>
                {datos.movimientos.map((m, i) => (
                  <FilaMovimiento key={m.id} movimiento={m} ultimo={i === datos.movimientos.length - 1} />
                ))}
              </Tarjeta>
            )}
          </Seccion>
        </>
      ) : null}
    </Pantalla>
  );
}

function BarraProgreso({ valor, total }: { valor: number; total: number }) {
  const tema = useTheme();
  const pct = total > 0 ? Math.min(1, valor / total) : 0;
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: tema.backgroundSelected, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: tema.acento }} />
    </View>
  );
}
