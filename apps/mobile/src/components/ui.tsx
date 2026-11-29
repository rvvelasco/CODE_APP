import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radio, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Componentes base. Regla heredada del Code System: botones sin emojis, solo texto.

export function Pantalla({
  children,
  recargando,
  onRecargar,
  sinBordeSuperior,
}: {
  children: ReactNode;
  recargando?: boolean;
  onRecargar?: () => void;
  /** En pantallas con encabezado de navegación el margen superior ya lo pone el header. */
  sinBordeSuperior?: boolean;
}) {
  const tema = useTheme();
  return (
    <SafeAreaView
      edges={sinBordeSuperior ? ['left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: tema.background }}>
      <ScrollView
        contentContainerStyle={estilos.contenido}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRecargar ? (
            <RefreshControl refreshing={!!recargando} onRefresh={onRecargar} tintColor={tema.acento} />
          ) : undefined
        }>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Titulo({ children, detalle }: { children: ReactNode; detalle?: ReactNode }) {
  return (
    <View style={{ gap: Spacing.one, marginBottom: Spacing.two }}>
      <ThemedText style={estilos.titulo}>{children}</ThemedText>
      {detalle ? <ThemedText themeColor="textSecondary">{detalle}</ThemedText> : null}
    </View>
  );
}

export function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: Spacing.two }}>
      <View style={estilos.filaEntre}>
        <ThemedText type="smallBold" themeColor="textSecondary" style={estilos.mayus}>
          {titulo}
        </ThemedText>
        {accion}
      </View>
      {children}
    </View>
  );
}

export function Tarjeta({
  children,
  style,
  destacada,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  destacada?: boolean;
  onPress?: () => void;
}) {
  const tema = useTheme();
  const base = [
    estilos.tarjeta,
    { backgroundColor: destacada ? tema.acentoSuave : tema.backgroundElement },
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

export function Boton({
  titulo,
  onPress,
  variante = 'principal',
  cargando,
  deshabilitado,
}: {
  titulo: string;
  onPress: () => void;
  variante?: 'principal' | 'secundario' | 'peligro' | 'texto';
  cargando?: boolean;
  deshabilitado?: boolean;
}) {
  const tema = useTheme();
  const fondo =
    variante === 'principal' ? tema.acento : variante === 'peligro' ? tema.error : 'transparent';
  const color: string =
    variante === 'principal' || variante === 'peligro'
      ? tema.textoSobreAcento
      : variante === 'secundario'
        ? tema.text
        : tema.acento;
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.boton,
        { backgroundColor: fondo },
        variante === 'secundario' && { borderWidth: 1, borderColor: tema.borde },
        variante === 'texto' && estilos.botonTexto,
        (pressed || inactivo) && { opacity: 0.6 },
      ]}>
      {cargando ? (
        <ActivityIndicator color={color} />
      ) : (
        <ThemedText type="smallBold" style={{ color, fontSize: 16 }}>
          {titulo}
        </ThemedText>
      )}
    </Pressable>
  );
}

export function Campo({ etiqueta, ayuda, ...props }: TextInputProps & { etiqueta: string; ayuda?: string }) {
  const tema = useTheme();
  return (
    <View style={{ gap: Spacing.one }}>
      <ThemedText type="smallBold">{etiqueta}</ThemedText>
      <TextInput
        placeholderTextColor={tema.textSecondary}
        {...props}
        style={[
          estilos.campo,
          { color: tema.text, borderColor: tema.borde, backgroundColor: tema.background },
          props.style,
        ]}
      />
      {ayuda ? (
        <ThemedText type="small" themeColor="textSecondary">
          {ayuda}
        </ThemedText>
      ) : null}
    </View>
  );
}

export function Etiqueta({ texto, color = 'textSecondary' }: { texto: string; color?: ThemeColor }) {
  const tema = useTheme();
  return (
    <View style={[estilos.etiqueta, { borderColor: tema[color] }]}>
      <ThemedText type="small" style={{ color: tema[color] }}>
        {texto}
      </ThemedText>
    </View>
  );
}

export function Cargando() {
  const tema = useTheme();
  return (
    <View style={estilos.centro}>
      <ActivityIndicator color={tema.acento} size="large" />
    </View>
  );
}

export function MensajeError({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <Tarjeta style={{ gap: Spacing.two }}>
      <ThemedText themeColor="error">{mensaje}</ThemedText>
      {onReintentar ? <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} /> : null}
    </Tarjeta>
  );
}

export function Vacio({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <View style={[estilos.centro, { gap: Spacing.one }]}>
      <ThemedText type="smallBold">{titulo}</ThemedText>
      {detalle ? (
        <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
          {detalle}
        </ThemedText>
      ) : null}
    </View>
  );
}

export const estilos = StyleSheet.create({
  contenido: {
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  titulo: { fontSize: 30, lineHeight: 36, fontWeight: 700 },
  mayus: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
  tarjeta: { borderRadius: Radio, padding: Spacing.three, gap: Spacing.one },
  boton: {
    minHeight: 50,
    borderRadius: Radio,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  botonTexto: { minHeight: 40, paddingHorizontal: Spacing.two },
  campo: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: Radio,
    paddingHorizontal: Spacing.three,
    fontSize: 17,
  },
  etiqueta: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 1,
  },
  centro: { alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.five },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
});
