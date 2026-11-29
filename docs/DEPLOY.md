# Deploy

## API en Railway

1. En el proyecto de Railway del cliente: **New → GitHub repo** (este repo).
2. En el servicio: Settings → **Config file path** = `apps/api/railway.json`
   (usa `apps/api/Dockerfile`, construido desde la raíz del repo).
3. **New → Database → PostgreSQL** y en el servicio de la API la variable
   `DATABASE_URL = ${{Postgres.DATABASE_URL}}`.
4. Variables del servicio:

   | Variable | Valor |
   |---|---|
   | `AUTH_SECRET` | texto largo aleatorio |
   | `CODE_SYSTEM_SECRET` | texto largo aleatorio (el mismo va en el Code System) |
   | `ADMIN_EMAILS` | mails de los administradores, separados por coma |
   | `MAIL_MODE` / `RESEND_API_KEY` / `MAIL_FROM` | `RESEND` + clave + remitente del dominio del cliente |
   | `PUSH_MODE` | `EXPO` |
   | `CORS_ORIGENES` | dominio del panel de admin, si se usa desde la web |

5. **Generate domain** → esa URL va en `apps/mobile/eas.json` (`EXPO_PUBLIC_API_URL`)
   y en el Code System (`APP_FIDELIZACION_URL`).
6. Al arrancar, el contenedor aplica las migraciones pendientes (`prisma migrate deploy`).
   El health check es `/salud`.
7. Primera vez: correr el seed una sola vez (premios de ejemplo) desde la
   pestaña del servicio o localmente apuntando a la base de Railway.

### Job diario (vencimientos)

Segundo servicio del mismo repo con el mismo config file, y en Settings:
- **Cron schedule:** `0 9 * * *` (06:00 de Argentina).
- **Start command:** `npm run job:diario`

## App en las tiendas (EAS)

Requiere las cuentas de Apple Developer (USD 99/año) y Google Play (USD 25) a
nombre del cliente.

```bash
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init          # agrega el projectId a app.json (necesario para push)
npx eas-cli@latest build --profile preview --platform ios      # TestFlight / prueba interna
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios
```

No hace falta una Mac: los builds corren en los servidores de Expo.

### Antes de mandar a revisión

- Ícono, splash y nombre definitivos (`app.json`, `assets/images`).
- `bundleIdentifier` / `package` definitivos (hoy `com.cliente.fidelizacion`).
- Política de privacidad publicada (URL) y "etiquetas de privacidad" de App Store.
- Cuenta de prueba para el revisor de Apple (un mail cuyo código puedan recibir).
- Google Play: si la cuenta es personal, prueba cerrada con 12 testers durante 14 días.
