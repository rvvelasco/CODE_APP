# App mobile (iPhone y Android)

Expo SDK 58 + Expo Router + TypeScript. Un solo código para las dos plataformas.

## Correr en tu teléfono (desarrollo)

1. Instalá **Expo Go** en el iPhone (App Store) o Android (Play Store).
2. Levantá la API (ver el README de la raíz) y copiá `.env.example` a `.env`
   poniendo la IP de tu computadora en la red Wi-Fi:
   `EXPO_PUBLIC_API_URL=http://192.168.0.10:3000`
3. Desde la raíz del repo: `npm run dev:mobile`
4. Escaneá el QR que aparece en la terminal con la cámara del iPhone
   (o desde Expo Go en Android). La app abre al instante y se recarga sola
   con cada cambio.

Limitaciones de Expo Go: no hay notificaciones push. Para probarlas hace falta
una *development build* (`npx eas-cli@latest build --profile development`),
que requiere la cuenta de Apple Developer.

## Estructura

- `src/app/` — pantallas (cada archivo es una ruta).
  - `(auth)/` — ingreso por mail y código (sin sesión).
  - `(tabs)/` — Inicio, Premios, Pedidos, Deseos, Perfil (con sesión).
  - `qr.tsx`, `canjes.tsx`, `movimientos.tsx`, `deseo-nuevo.tsx` — pantallas apiladas.
- `src/lib/` — cliente de la API, sesión (token en el llavero del teléfono),
  formato de números y fechas, notificaciones.
- `src/components/ui.tsx` — componentes base (botones solo con texto, sin emojis).
- `src/constants/theme.ts` — colores. El acento es provisorio hasta tener la marca.

## Comandos

- `npm run typecheck -w @app/mobile`
- `npx expo export --platform ios` — verifica que el bundle compile.
