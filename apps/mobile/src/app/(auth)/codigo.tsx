import type { SesionDTO } from '@app/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Campo, Pantalla, Titulo } from '@/components/ui';
import { llamar, mensajeDeError } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

export default function Codigo() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const { iniciar } = useSesion();
  const [codigo, setCodigo] = useState('');
  const [verificando, setVerificando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);

  async function verificar(valor = codigo) {
    setVerificando(true);
    setAviso(null);
    try {
      const sesion = await llamar<SesionDTO>('/auth/verificar', {
        metodo: 'POST',
        cuerpo: { email, codigo: valor },
      });
      // Al cambiar la sesión, la navegación protegida lleva a las pestañas.
      await iniciar(sesion);
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true });
      setVerificando(false);
    }
  }

  async function reenviar() {
    setReenviando(true);
    try {
      await llamar('/auth/codigo', { metodo: 'POST', cuerpo: { email } });
      setAviso({ texto: 'Te mandamos un código nuevo.', error: false });
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true });
    } finally {
      setReenviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <Titulo detalle={`Lo mandamos a ${email}. Revisá también el correo no deseado.`}>
          Ingresá el código
        </Titulo>
        <Campo
          etiqueta="Código de 6 números"
          value={codigo}
          onChangeText={(t) => {
            const limpio = t.replace(/\D/g, '').slice(0, 6);
            setCodigo(limpio);
            if (limpio.length === 6) void verificar(limpio);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center' }}
        />
        {aviso ? <ThemedText themeColor={aviso.error ? 'error' : 'exito'}>{aviso.texto}</ThemedText> : null}
        <Boton
          titulo="Entrar"
          onPress={() => void verificar()}
          cargando={verificando}
          deshabilitado={codigo.length !== 6}
        />
        <Boton titulo="Mandar otro código" variante="texto" onPress={reenviar} cargando={reenviando} />
        <Boton titulo="Usar otro mail" variante="texto" onPress={() => router.back()} />
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
