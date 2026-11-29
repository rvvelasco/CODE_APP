import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Campo, Pantalla, Titulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { llamar, mensajeDeError } from '@/lib/api';

export default function Ingresar() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valido = /^\S+@\S+\.\S+$/.test(email.trim());

  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      const limpio = email.trim().toLowerCase();
      await llamar('/auth/codigo', { metodo: 'POST', cuerpo: { email: limpio } });
      router.push({ pathname: '/codigo', params: { email: limpio } });
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <View style={{ height: Spacing.five }} />
        <Titulo detalle="Sumá puntos con cada compra, en la web y en el local, y canjealos por premios.">
          Te damos la bienvenida
        </Titulo>
        <Campo
          etiqueta="Tu mail"
          ayuda="Usá el mismo mail con el que comprás en la tienda online: así vemos tus pedidos y sumás puntos."
          value={email}
          onChangeText={setEmail}
          placeholder="nombre@mail.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={() => valido && void enviar()}
        />
        {error ? <ThemedText themeColor="error">{error}</ThemedText> : null}
        <Boton titulo="Recibir código" onPress={enviar} cargando={enviando} deshabilitado={!valido} />
        <ThemedText type="small" themeColor="textSecondary">
          Te mandamos un código de 6 números. No hace falta contraseña.
        </ThemedText>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
