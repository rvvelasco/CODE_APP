import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// El token de sesión se guarda en el llavero del teléfono (Keychain en iPhone,
// Keystore en Android). En la web de desarrollo cae a localStorage.

export async function leer(clave: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(clave) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(clave);
}

export async function guardar(clave: string, valor: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (valor === null) globalThis.localStorage?.removeItem(clave);
      else globalThis.localStorage?.setItem(clave, valor);
    } catch {
      // Sin almacenamiento (modo privado): la sesión dura lo que la pestaña.
    }
    return;
  }
  if (valor === null) await SecureStore.deleteItemAsync(clave);
  else await SecureStore.setItemAsync(clave, valor);
}
