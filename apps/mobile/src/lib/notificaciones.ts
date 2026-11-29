import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { llamar } from './api';

/**
 * Pide permiso de notificaciones y registra el token de Expo Push en la API.
 * Solo funciona en un teléfono real con una development build o la app
 * publicada (no en Expo Go ni en simuladores); en esos casos no hace nada.
 */
export async function registrarNotificaciones(): Promise<void> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return; // Se completa al vincular el proyecto con EAS.

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Novedades',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const actual = await Notifications.getPermissionsAsync();
    const permiso = actual.granted ? actual : await Notifications.requestPermissionsAsync();
    if (!permiso.granted) return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await llamar('/me/dispositivos', {
      metodo: 'POST',
      cuerpo: { token, plataforma: Platform.OS },
    });
  } catch (e) {
    console.warn('No se pudieron activar las notificaciones', e);
  }
}
