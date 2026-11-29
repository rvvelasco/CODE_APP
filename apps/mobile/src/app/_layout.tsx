import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { registrarNotificaciones } from '@/lib/notificaciones';
import { ProveedorSesion, useSesion } from '@/lib/sesion';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { cargando, usuario } = useSesion();
  const esquema = useColorScheme();
  const colores = Colors[esquema === 'dark' ? 'dark' : 'light'];

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync();
  }, [cargando]);

  useEffect(() => {
    if (usuario) void registrarNotificaciones();
  }, [usuario]);

  if (cargando) return null;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colores.acento,
        headerTitleStyle: { color: colores.text },
        headerBackButtonDisplayMode: 'minimal',
      }}>
      {/* Con sesión */}
      <Stack.Protected guard={!!usuario}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="qr" options={{ presentation: 'modal', title: 'Sumá puntos en el local' }} />
        <Stack.Screen name="movimientos" options={{ title: 'Historial de puntos' }} />
        <Stack.Screen name="canjes" options={{ title: 'Mis canjes' }} />
        <Stack.Screen name="deseo-nuevo" options={{ presentation: 'modal', title: 'Sugerir un producto' }} />
      </Stack.Protected>

      {/* Sin sesión */}
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const esquema = useColorScheme();
  return (
    <ThemeProvider value={esquema === 'dark' ? DarkTheme : DefaultTheme}>
      <ProveedorSesion>
        <Navegacion />
      </ProveedorSesion>
    </ThemeProvider>
  );
}
