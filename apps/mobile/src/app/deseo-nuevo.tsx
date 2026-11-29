import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Boton, Campo, Pantalla } from '@/components/ui';
import { llamar, mensajeDeError } from '@/lib/api';

export default function DeseoNuevo() {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [url, setUrl] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      await llamar('/deseos', {
        metodo: 'POST',
        cuerpo: {
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || null,
          urlReferencia: url.trim() || null,
        },
      });
      router.back();
    } catch (e) {
      setError(mensajeDeError(e));
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla sinBordeSuperior>
        <Campo
          etiqueta="¿Qué te gustaría que vendamos?"
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ej.: dijes de acero quirúrgico"
          maxLength={120}
          autoFocus
        />
        <Campo
          etiqueta="Detalles (opcional)"
          value={descripcion}
          onChangeText={setDescripcion}
          placeholder="Colores, medidas, para qué lo usarías…"
          multiline
          maxLength={1000}
          style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }}
        />
        <Campo
          etiqueta="Link de referencia (opcional)"
          value={url}
          onChangeText={setUrl}
          placeholder="https://…"
          autoCapitalize="none"
          keyboardType="url"
        />
        {error ? <ThemedText themeColor="error">{error}</ThemedText> : null}
        <Boton titulo="Enviar sugerencia" onPress={enviar} cargando={enviando} deshabilitado={titulo.trim().length < 3} />
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
