import type { MovimientoDTO } from '@app/shared';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { conSigno, formatoFecha } from '@/lib/formato';

export function FilaMovimiento({ movimiento: m, ultimo }: { movimiento: MovimientoDTO; ultimo?: boolean }) {
  const tema = useTheme();
  const pendiente = m.disponibleDesde !== null && new Date(m.disponibleDesde) > new Date();
  return (
    <View
      style={[
        estilos.fila,
        !ultimo && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tema.borde },
      ]}>
      <View style={{ flex: 1, gap: 2 }}>
        <ThemedText type="small">{m.descripcion}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatoFecha(m.fecha)}
          {pendiente && m.disponibleDesde ? ` · disponible desde el ${formatoFecha(m.disponibleDesde)}` : ''}
        </ThemedText>
      </View>
      <ThemedText type="smallBold" style={{ color: m.puntos >= 0 ? tema.exito : tema.text }}>
        {conSigno(m.puntos)}
      </ThemedText>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
});
