# CLAUDE.md — Guía del proyecto

App de fidelización para iPhone y Android de una tienda de insumos de bijou,
más su backend. Más adelante: suscripción, cursos, marketplace de bijou armada
y ranking de vendedores (ver `docs/FASES.md`).

## Contexto

- El cliente ya usa el **Code System** (otro repo: facturación ARCA, POS
  multi-local, stock, Tienda Nube). Esta app **no** lo reemplaza: el Code
  System le manda eventos firmados (pedidos web, ventas del local) y valida los
  códigos de canje. Contrato en `docs/INTEGRACION-CODE-SYSTEM.md`.
- Hay decisiones de negocio sin cerrar (puntos por peso, vencimientos,
  titular legal, cobro de la suscripción…). Los valores actuales son supuestos
  y casi todos se cambian desde la configuración, sin tocar código. Ver
  `docs/DECISIONES.md` antes de asumir una regla.

## Stack

- `apps/api` — Node 22 · Hono · Prisma 6 · PostgreSQL (también en desarrollo) · Zod 4 · Vitest.
- `apps/mobile` — Expo SDK 58 · Expo Router · React Native · TypeScript.
  Expo cambia mucho entre versiones: leer `apps/mobile/AGENTS.md` y la doc
  versionada antes de usar una API de Expo de memoria.
- `packages/shared` — enums, reglas de puntos y tipos del contrato de la API
  (lo usan la API y la app: si cambia una respuesta, la app no compila).

## Comandos (desde la raíz)

- `docker compose up -d` — Postgres local (base de desarrollo + base de pruebas).
- `npm install` · `npm run dev:api` · `npm run dev:mobile`
- `npm test` — reglas compartidas + API contra Postgres real (`fidelizacion_test`).
- `npm run typecheck` — los tres paquetes.
- `npm run db:migrate -w @app/api -- --name <cambio>` · `npm run db:seed -w @app/api`

## Convenciones

- Código, textos y nombres en español rioplatense (como el Code System).
- "Enums" como `String` validados en la app; valores en `packages/shared/src/enums.ts`.
- Dinero: `Decimal` en la base y `decimal.js` para calcular. Puntos: enteros,
  siempre redondeados hacia abajo.
- **Toda operación que cambia el saldo de puntos bloquea la fila del usuario**
  (`bloquearUsuario`) dentro de una transacción. El saldo sale de los lotes
  (`LotePuntos.restantes`) menos `Usuario.puntosDeuda`, nunca de sumar movimientos.
- Eventos del Code System: idempotentes por `id` del evento y por
  `(origen, referencia)` del lote. Nunca acreditar dos veces la misma compra.
- Errores esperados: `ErrorApp(status, CODIGO, "mensaje para el usuario")`.
- UI: **sin emojis en los botones** (pedido del dueño en el Code System). Colores
  solo desde `apps/mobile/src/constants/theme.ts`.
- Cada endpoint nuevo lleva su prueba en `apps/api/test/`.

## No hacer

- No commitear `.env`, credenciales de Apple/Google, ni claves de Mercado Pago.
- No usar `prisma migrate reset` sobre bases con datos reales.
- No tocar el repo del Code System desde acá: los cambios del lado del Code
  System se documentan en `docs/INTEGRACION-CODE-SYSTEM.md` y se hacen allá.
- No cobrar dentro de la app sin revisar la regla de Apple/Google sobre pagos
  de contenido digital (ver `docs/DECISIONES.md`).
