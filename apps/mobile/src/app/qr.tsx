import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { ThemedText } from '@/components/themed-text';
import { Pantalla, Tarjeta } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useUsuario } from '@/lib/sesion';

// El cajero escanea este QR desde el POS del Code System para sumar los puntos
// de la compra a esta cuenta.
export default function MiQr() {
  const usuario = useUsuario();
  return (
    <Pantalla sinBordeSuperior>
      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        Mostrale este código a quien te cobra para sumar los puntos de tu compra.
      </ThemedText>
      <Tarjeta style={{ alignItems: 'center', gap: Spacing.three, padding: Spacing.five }}>
        <View style={{ padding: Spacing.three, backgroundColor: '#FFFFFF', borderRadius: 12 }}>
          <QRCode value={usuario.codigoQr} size={220} backgroundColor="#FFFFFF" color="#000000" />
        </View>
        <ThemedText type="code" style={{ fontSize: 22, letterSpacing: 4 }}>
          {usuario.codigoQr}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Si no se puede escanear, dictá el código.
        </ThemedText>
      </Tarjeta>
    </Pantalla>
  );
}
