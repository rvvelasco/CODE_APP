import { Stack } from 'expo-router';

export default function LayoutIngreso() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="codigo" />
    </Stack>
  );
}
