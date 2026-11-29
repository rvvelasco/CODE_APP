import type { CanjeDTO, EstadoCanje } from '@app/shared';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Cargando, Etiqueta, MensajeError, Pantalla, Tarjeta, Vacio, estilos } from '@/components/ui';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { llamar } from '@/lib/api';
import { formatoFecha, formatoPuntos } from '@/lib/formato';
import { useDatos } from '@/lib/usar-datos';

const ESTADO: Record<EstadoCanje, { texto: string; color: ThemeColor }> = {
  EMITIDO: { texto: 'Listo para usar', color: 'exito' },
  USADO: { texto: 'Usado', color: 'textSecondary' },
  ANULADO: { texto: 'Anulado', color: 'textSecondary' },
  VENCIDO: { texto: 'Vencido', color: 'textSecondary' },
};

export default function Canjes() {
  const [copiado, setCopiado] = useState<string | null>(null);
  const { datos, error, cargando, recargando, recargar } = useDatos(() => llamar<CanjeDTO[]>('/me/canjes'));

  async function copiar(codigo: string) {
    await Clipboard.setStringAsync(codigo);
    setCopiado(codigo);
  }

  return (
    <Pantalla sinBordeSuperior recargando={recargando} onRecargar={recargar}>
      <ThemedText themeColor="textSecondary">
        Usá el código en el carrito de la tienda online o mostralo en el local.
      </ThemedText>
      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}
      {datos && datos.length === 0 ? (
        <Vacio titulo="Todavía no canjeaste premios" detalle="Cuando canjees uno, su código aparece acá." />
      ) : null}
      {datos?.map((c) => {
        const activo = c.estado === 'EMITIDO';
        return (
          <Tarjeta key={c.id} destacada={activo} style={{ gap: Spacing.two }}>
            <View style={estilos.filaEntre}>
              <ThemedText type="smallBold" style={{ fontSize: 17, flex: 1 }}>
                {c.premio.nombre}
              </ThemedText>
              <Etiqueta texto={ESTADO[c.estado].texto} color={ESTADO[c.estado].color} />
            </View>
            <ThemedText
              type="code"
              style={{ fontSize: 26, letterSpacing: 3, opacity: activo ? 1 : 0.5 }}
              selectable>
              {c.codigo}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatoPuntos(c.puntos)} · {activo ? `vence el ${formatoFecha(c.venceEn)}` : formatoFecha(c.creadoEn)}
            </ThemedText>
            {activo ? (
              <Boton
                titulo={copiado === c.codigo ? 'Código copiado' : 'Copiar código'}
                variante="secundario"
                onPress={() => void copiar(c.codigo)}
              />
            ) : null}
          </Tarjeta>
        );
      })}
    </Pantalla>
  );
}
