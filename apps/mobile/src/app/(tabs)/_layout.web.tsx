import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

// Versión web (solo para desarrollo y pruebas): pestañas abajo como en el
// teléfono. En iPhone y Android se usan las pestañas nativas de _layout.tsx.
export default function PestanasWeb() {
  const colores = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colores.acento,
        tabBarInactiveTintColor: colores.textSecondary,
        tabBarStyle: { backgroundColor: colores.background, borderTopColor: colores.borde },
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="premios" options={{ title: 'Premios' }} />
      <Tabs.Screen name="pedidos" options={{ title: 'Pedidos' }} />
      <Tabs.Screen name="deseos" options={{ title: 'Deseos' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
