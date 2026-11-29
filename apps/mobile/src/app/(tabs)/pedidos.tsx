import type { EstadoPedido, PedidoDTO } from '@app/shared';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Cargando, Etiqueta, MensajeError, Pantalla, Tarjeta, Titulo, Vacio, estilos } from '@/components/ui';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { llamar } from '@/lib/api';
import { formatoFecha, formatoPesos, formatoPuntos } from '@/lib/formato';
import { useUsuario } from '@/lib/sesion';
import { useDatos } from '@/lib/usar-datos';

const COLOR_ESTADO: Record<EstadoPedido, ThemeColor> = {
  PAGO_PENDIENTE: 'alerta',
  PAGADO: 'acento',
  DESPACHADO: 'acento',
  ENTREGADO: 'exito',
  CANCELADO: 'textSecondary',
};

export default function Pedidos() {
  const usuario = useUsuario();
  const { datos, error, cargando, recargando, recargar } = useDatos(() => llamar<PedidoDTO[]>('/me/pedidos'));

  return (
    <Pantalla recargando={recargando} onRecargar={recargar}>
      <Titulo detalle={`Compras de la tienda online hechas con ${usuario.email}.`}>Mis pedidos</Titulo>

      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}
      {datos && datos.length === 0 ? (
        <Vacio
          titulo="Todavía no hay pedidos"
          detalle="Cuando compres en la tienda online con este mail, vas a ver acá el estado de tu pedido."
        />
      ) : null}

      {datos?.map((p) => (
        <Tarjeta key={p.id} style={{ gap: Spacing.two }}>
          <View style={estilos.filaEntre}>
            <ThemedText type="smallBold" style={{ fontSize: 17 }}>
              Pedido #{p.numero ?? '-'}
            </ThemedText>
            <ThemedText type="smallBold">{formatoPesos(p.total)}</ThemedText>
          </View>
          <Etiqueta texto={p.etiquetaEstado} color={COLOR_ESTADO[p.estado]} />
          <ThemedText type="small" themeColor="textSecondary">
            {formatoFecha(p.fecha)}
            {p.despachadoEn ? ` · despachado el ${formatoFecha(p.despachadoEn)}` : ''}
          </ThemedText>
          {p.puntos ? <ThemedText type="small">Sumó {formatoPuntos(p.puntos)}</ThemedText> : null}
          {p.urlSeguimiento ? (
            <Boton
              titulo="Seguir el envío"
              variante="secundario"
              onPress={() => void WebBrowser.openBrowserAsync(p.urlSeguimiento!)}
            />
          ) : null}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
