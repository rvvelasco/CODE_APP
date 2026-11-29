# App de fidelización — tienda de bijou

App para iPhone y Android (Expo) y su backend (API + PostgreSQL en Railway).

**Fase 1 (base, en desarrollo):** puntos por compras en la web y en el local,
premios y canjes, estado de los pedidos de Tienda Nube y lista de deseos con
votos. Plan completo y estado en [`docs/FASES.md`](docs/FASES.md).

## Estructura

```
apps/api        API (Hono + Prisma + PostgreSQL)
apps/mobile     App iPhone/Android (Expo + Expo Router)
packages/shared Reglas de puntos, enums y tipos de la API compartidos
docs/           Fases, decisiones pendientes, integración, deploy
```

## Arrancar en tu computadora

Requisitos: Node 22 y Docker Desktop (para Postgres).

```bash
docker compose up -d
npm install
cp apps/api/.env.example apps/api/.env
npm run db:migrate -w @app/api
npm run db:seed -w @app/api
npm run dev:api
```

La API queda en `http://localhost:3000` (`/salud` responde `{"ok":true}`).
En desarrollo los códigos de ingreso se imprimen en la consola de la API (no se manda mail).

En otra terminal, la app: ver [`apps/mobile/README.md`](apps/mobile/README.md)
(se prueba en el iPhone con Expo Go escaneando un QR).

## Verificar

```bash
npm run typecheck
npm test
```

## Documentación

- [`docs/FASES.md`](docs/FASES.md) — qué está hecho y qué sigue.
- [`docs/DECISIONES.md`](docs/DECISIONES.md) — preguntas abiertas con el cliente y supuestos tomados.
- [`docs/INTEGRACION-CODE-SYSTEM.md`](docs/INTEGRACION-CODE-SYSTEM.md) — qué tiene que mandar el Code System.
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — Railway, builds de la app y publicación en las tiendas.
