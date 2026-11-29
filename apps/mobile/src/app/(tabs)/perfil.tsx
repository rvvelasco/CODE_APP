import type { UsuarioDTO } from '@app/shared';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Campo, Pantalla, Seccion, Tarjeta, Titulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { llamar, mensajeDeError } from '@/lib/api';
import { useSesion, useUsuario } from '@/lib/sesion';

function preguntar(titulo: string, mensaje: string, confirmar: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${titulo}\n\n${mensaje}`) ?? false);
  return new Promise((resolve) =>
    Alert.alert(titulo, mensaje, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmar, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function Perfil() {
  const usuario = useUsuario();
  const { cerrar, actualizarUsuario } = useSesion();
  const [nombre, setNombre] = useState(usuario.nombre ?? '');
  const [documento, setDocumento] = useState(usuario.documento ?? '');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);

  const cambios = nombre.trim() !== (usuario.nombre ?? '') || documento.trim() !== (usuario.documento ?? '');

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    try {
      const u = await llamar<UsuarioDTO>('/me', {
        metodo: 'PATCH',
        cuerpo: { nombre: nombre.trim() || null, documento: documento.trim() || null },
      });
      actualizarUsuario(u);
      setDocumento(u.documento ?? '');
      setAviso({ texto: 'Datos guardados.', error: false });
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true });
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar() {
    const primera = await preguntar(
      'Eliminar mi cuenta',
      'Se borran tus datos y tus puntos. Esta acción no se puede deshacer.',
      'Continuar',
    );
    if (!primera) return;
    const segunda = await preguntar('¿Seguro?', 'Vas a perder todos tus puntos y canjes sin usar.', 'Eliminar');
    if (!segunda) return;
    try {
      await llamar('/me', { metodo: 'DELETE' });
      await cerrar();
    } catch (e) {
      Alert.alert('No se pudo eliminar', mensajeDeError(e));
    }
  }

  return (
    <Pantalla>
      <Titulo detalle={usuario.email}>Perfil</Titulo>

      <Seccion titulo="Tus datos">
        <Tarjeta style={{ gap: Spacing.three }}>
          <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} autoComplete="name" />
          <Campo
            etiqueta="Documento (DNI)"
            ayuda="Opcional. Sirve para sumar puntos en el local si no mostrás el QR."
            value={documento}
            onChangeText={setDocumento}
            keyboardType="number-pad"
          />
          {aviso ? <ThemedText themeColor={aviso.error ? 'error' : 'exito'}>{aviso.texto}</ThemedText> : null}
          <Boton titulo="Guardar" onPress={guardar} cargando={guardando} deshabilitado={!cambios} />
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Cuenta">
        <Tarjeta style={{ gap: Spacing.two }}>
          <ThemedText>
            Plan: {usuario.plan === 'PREMIUM' ? 'con suscripción' : 'gratis'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Muy pronto: suscripción con cursos, marketplace para vender tu bijou y más puntos por compra.
          </ThemedText>
        </Tarjeta>
        <Boton titulo="Cerrar sesión" variante="secundario" onPress={() => void cerrar()} />
        <Boton titulo="Eliminar mi cuenta" variante="texto" onPress={() => void eliminar()} />
      </Seccion>
    </Pantalla>
  );
}
