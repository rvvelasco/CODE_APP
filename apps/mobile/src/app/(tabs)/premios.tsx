import type { CanjeDTO, PremioDTO, ResumenPuntosDTO } from '@app/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Cargando, Etiqueta, MensajeError, Pantalla, Tarjeta, Titulo, Vacio, estilos } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { llamar, mensajeDeError } from '@/lib/api';
import { formatoPesos, formatoPuntos } from '@/lib/formato';
import { useUsuario } from '@/lib/sesion';
import { useDatos } from '@/lib/usar-datos';

function confirmar(titulo: string, mensaje: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${titulo}\n\n${mensaje}`) ?? true);
  return new Promise((resolve) =>
    Alert.alert(titulo, mensaje, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Canjear', onPress: () => resolve(true) },
    ]),
  );
}

function detallePremio(p: PremioDTO): string | null {
  if (p.tipo === 'CUPON_PORCENTAJE' && p.valor) return `${Number(p.valor)}% de descuento`;
  if (p.tipo === 'CUPON_MONTO' && p.valor) return `${formatoPesos(p.valor)} de descuento`;
  return null;
}

export default function Premios() {
  const usuario = useUsuario();
  const [canjeando, setCanjeando] = useState<string | null>(null);
  const { datos, setDatos, error, cargando, recargando, recargar } = useDatos(async () => {
    const [premios, resumen] = await Promise.all([
      llamar<PremioDTO[]>('/premios'),
      llamar<ResumenPuntosDTO>('/me/puntos'),
    ]);
    return { premios, resumen };
  });

  async function canjear(p: PremioDTO) {
    const ok = await confirmar(
      `Canjear ${p.nombre}`,
      `Se descuentan ${formatoPuntos(p.costoPuntos)}. Vas a recibir un código para usar en la web o en el local.`,
    );
    if (!ok) return;
    setCanjeando(p.id);
    try {
      const canje = await llamar<CanjeDTO>(`/premios/${p.id}/canjear`, { metodo: 'POST' });
      if (datos) {
        setDatos({
          ...datos,
          resumen: { ...datos.resumen, disponibles: datos.resumen.disponibles - canje.puntos },
        });
      }
      router.push('/canjes');
    } catch (e) {
      Alert.alert('No se pudo canjear', mensajeDeError(e));
    } finally {
      setCanjeando(null);
    }
  }

  const disponibles = datos?.resumen.disponibles ?? 0;

  return (
    <Pantalla recargando={recargando} onRecargar={recargar}>
      <Titulo detalle={datos ? `Tenés ${formatoPuntos(disponibles)} para canjear.` : undefined}>Premios</Titulo>
      <Boton titulo="Ver mis canjes" variante="secundario" onPress={() => router.push('/canjes')} />

      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}
      {datos && datos.premios.length === 0 ? (
        <Vacio titulo="Todavía no hay premios" detalle="Muy pronto vas a poder canjear tus puntos." />
      ) : null}

      {datos?.premios.map((p) => {
        const bloqueadoPorPlan = p.soloPremium && usuario.plan !== 'PREMIUM';
        const faltan = p.costoPuntos - disponibles;
        const calculado = detallePremio(p);
        // No repetir el descuento si el nombre ya lo dice ("10% de descuento").
        const sinEspacios = (t: string) => t.replace(/\s/g, '').toLowerCase();
        const detalle =
          calculado && !sinEspacios(p.nombre).includes(sinEspacios(calculado)) ? calculado : null;
        return (
          <Tarjeta key={p.id} style={{ gap: Spacing.two }}>
            <View style={estilos.filaEntre}>
              <ThemedText type="smallBold" style={{ fontSize: 17, flex: 1 }}>
                {p.nombre}
              </ThemedText>
              <ThemedText type="smallBold" themeColor="acento">
                {formatoPuntos(p.costoPuntos)}
              </ThemedText>
            </View>
            {detalle ? <ThemedText type="small">{detalle}</ThemedText> : null}
            {p.descripcion ? (
              <ThemedText type="small" themeColor="textSecondary">
                {p.descripcion}
              </ThemedText>
            ) : null}
            <View style={{ flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' }}>
              {p.soloPremium ? <Etiqueta texto="Con suscripción" color="acento" /> : null}
              {p.stock !== null && p.stock <= 5 ? <Etiqueta texto={`Quedan ${p.stock}`} color="alerta" /> : null}
            </View>
            {bloqueadoPorPlan ? (
              <ThemedText type="small" themeColor="textSecondary">
                Disponible para cuentas con suscripción.
              </ThemedText>
            ) : faltan > 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Te faltan {formatoPuntos(faltan)}.
              </ThemedText>
            ) : (
              <Boton titulo="Canjear" onPress={() => void canjear(p)} cargando={canjeando === p.id} />
            )}
          </Tarjeta>
        );
      })}
    </Pantalla>
  );
}
