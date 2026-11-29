import type { DeseoDTO } from '@app/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Cargando, Etiqueta, MensajeError, Pantalla, Tarjeta, Titulo, Vacio, estilos } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { llamar, mensajeDeError } from '@/lib/api';
import { useDatos } from '@/lib/usar-datos';

type Orden = 'votos' | 'recientes';

export default function Deseos() {
  const [orden, setOrden] = useState<Orden>('votos');
  const { datos, setDatos, error, cargando, recargando, recargar } = useDatos(() =>
    llamar<DeseoDTO[]>(`/deseos?orden=${orden}`),
  );

  async function cambiarOrden(o: Orden) {
    setOrden(o);
    try {
      setDatos(await llamar<DeseoDTO[]>(`/deseos?orden=${o}`));
    } catch (e) {
      Alert.alert('No se pudo cargar', mensajeDeError(e));
    }
  }

  async function votar(d: DeseoDTO) {
    try {
      const actualizado = await llamar<DeseoDTO>(`/deseos/${d.id}/voto`, {
        metodo: d.votadoPorMi ? 'DELETE' : 'POST',
      });
      setDatos((datos ?? []).map((x) => (x.id === d.id ? { ...actualizado, esMio: x.esMio } : x)));
    } catch (e) {
      Alert.alert('No se pudo votar', mensajeDeError(e));
    }
  }

  return (
    <Pantalla recargando={recargando} onRecargar={recargar}>
      <Titulo detalle="Contanos qué te gustaría que traigamos y votá las ideas de otros. Las más pedidas las evaluamos para importar.">
        Lista de deseos
      </Titulo>
      <Boton titulo="Sugerir un producto" onPress={() => router.push('/deseo-nuevo')} />

      <View style={{ flexDirection: 'row', gap: Spacing.two }}>
        <View style={{ flex: 1 }}>
          <Boton
            titulo="Más votados"
            variante={orden === 'votos' ? 'principal' : 'secundario'}
            onPress={() => void cambiarOrden('votos')}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Boton
            titulo="Recientes"
            variante={orden === 'recientes' ? 'principal' : 'secundario'}
            onPress={() => void cambiarOrden('recientes')}
          />
        </View>
      </View>

      {cargando && !datos ? <Cargando /> : null}
      {error && !datos ? <MensajeError mensaje={error} onReintentar={recargar} /> : null}
      {datos && datos.length === 0 ? (
        <Vacio titulo="Todavía no hay sugerencias" detalle="Sé la primera persona en sugerir algo." />
      ) : null}

      {datos?.map((d) => (
        <Tarjeta key={d.id} style={{ gap: Spacing.two }}>
          <View style={estilos.filaEntre}>
            <ThemedText type="smallBold" style={{ fontSize: 17, flex: 1 }}>
              {d.titulo}
            </ThemedText>
            <ThemedText type="smallBold" themeColor="acento">
              {d.votos} {d.votos === 1 ? 'voto' : 'votos'}
            </ThemedText>
          </View>
          {d.descripcion ? (
            <ThemedText type="small" themeColor="textSecondary">
              {d.descripcion}
            </ThemedText>
          ) : null}
          <View style={{ flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' }}>
            {d.estado !== 'NUEVO' ? (
              <Etiqueta texto={d.etiquetaEstado} color={d.estado === 'CONSEGUIDO' ? 'exito' : 'acento'} />
            ) : null}
            {d.esMio ? <Etiqueta texto="Tu sugerencia" /> : null}
          </View>
          <Boton
            titulo={d.votadoPorMi ? 'Quitar mi voto' : 'Yo también lo quiero'}
            variante={d.votadoPorMi ? 'secundario' : 'principal'}
            onPress={() => void votar(d)}
          />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
