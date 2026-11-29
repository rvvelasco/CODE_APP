# Fases del proyecto

Estado al 29/11/2026. Horas y costos estimados en el documento de plan
compartido con el cliente.

## Fase 1 — Lanzamiento (puntos, pedidos, deseos)

### Hecho

**API (`apps/api`)**
- [x] Login sin contraseña: código de 6 dígitos por mail (límite de 5 por hora,
      5 intentos por código, vence a los 10 minutos). Sesiones de 180 días revocables.
- [x] Roles (`USUARIO`, `MODERADOR`, `ADMIN`) y planes (`GRATIS`, `PREMIUM`).
      Los mails de `ADMIN_EMAILS` entran como admin.
- [x] Configuración de negocio editable (`/admin/config`): puntos por peso,
      días de espera, vencimiento, multiplicador premium, niveles, etc.
- [x] Motor de puntos por lotes: pendientes → disponibles, vencimiento FIFO,
      reversión por cancelación (lo ya usado queda como deuda y se salda con la
      próxima compra), ajustes manuales, niveles Bronce/Plata/Oro.
- [x] Recepción de eventos firmados (HMAC) del Code System: pedidos web y
      ventas del local (por QR de la app o por DNI), idempotentes.
- [x] Al registrarse, se vinculan los pedidos previos hechos con ese mail
      (suman puntos los de los últimos 90 días).
- [x] Premios y canjes con código (`K7M2-QX9P`), stock, premios solo para
      cuentas pagas, validación y uso desde el Code System, anulación, vencimiento
      con devolución de puntos.
- [x] Estado de pedidos de Tienda Nube para el cliente.
- [x] Lista de deseos con votos; el admin la marca "Evaluando" / "Llegó" y se
      avisa por push a quienes votaron.
- [x] Notificaciones push (Expo) al sumar puntos, al despacharse un pedido y
      cuando llega un deseo.
- [x] Eliminar la cuenta (exigido por Apple).
- [x] Auditoría de acciones de admin. Job diario de vencimientos.
- [x] 26 pruebas de integración contra PostgreSQL + 7 de reglas compartidas.

**App (`apps/mobile`)**
- [x] Ingreso por mail + código.
- [x] Inicio: saldo, pendientes, deuda, próximo vencimiento, nivel y progreso,
      últimos movimientos.
- [x] QR para sumar puntos en el local.
- [x] Premios y canje, "Mis canjes" con código para copiar.
- [x] Mis pedidos con estado, puntos y link de seguimiento.
- [x] Lista de deseos: sugerir, votar, ordenar.
- [x] Perfil: nombre, DNI, cerrar sesión, eliminar cuenta.
- [x] Compila para iOS, Android y web (`expo export`); recorrido completo
      probado en navegador contra la API.

**Infraestructura**
- [x] Dockerfile de la API + `railway.json` (health check, migraciones al arrancar).
- [x] CI en GitHub Actions: typecheck + pruebas con Postgres.

### Pendiente para cerrar la Fase 1

- [ ] **Lado Code System** (otro repo): mandar los eventos y validar canjes
      según `docs/INTEGRACION-CODE-SYSTEM.md`. Estimado 12–18 h.
- [ ] **Panel de administración** como sección nueva del Code System
      (premios, config, deseos, usuarios, ajustes). Los endpoints ya existen.
- [ ] Marca: nombre de la app, logo, ícono, colores (hoy son provisorios).
- [ ] Textos legales: términos y condiciones del programa de puntos, política de
      privacidad (Ley 25.326). Enlaces desde Perfil.
- [ ] Cuentas de Apple Developer y Google Play a nombre del cliente; vincular
      el proyecto con EAS (`projectId`) para builds y push.
- [ ] Mail real (Resend u otro) con dominio del cliente.
- [ ] Deploy en Railway (ver `docs/DEPLOY.md`) y prueba con TestFlight.
- [ ] Sumar Sentry (errores) y analítica básica.

## Fase 2 — Suscripción y cursos

- Cobro de la suscripción: Apple/Google dentro de la app (RevenueCat) y/o
  Mercado Pago por la web. **Depende de la decisión 6** (`docs/DECISIONES.md`).
- `Suscripcion` (estado, proveedor, vence), webhooks de RevenueCat / Mercado
  Pago que actualizan `Usuario.plan`.
- Cursos: `Curso`, `Leccion` (video en Bunny Stream con URL firmada),
  `Material` (con link al producto de Tienda Nube), progreso por usuario.
- Botón "Comprar el kit": arma el carrito de Tienda Nube con los materiales.
- Premio tipo `CURSO` (canjear puntos por un curso).

## Fase 3 — Marketplace de bijou armada

- Requiere: decisión de envíos y consulta con el contador (decisiones 1, 2 y 5).
- `Publicacion` (fotos, precio, stock, estado de moderación), cola de revisión
  para `MODERADOR`, motivos de rechazo, denuncias y bloqueos (exigido por Apple).
- Vinculación de la cuenta de Mercado Pago de cada vendedor (OAuth) y cobro con
  `marketplace_fee` (comisión configurable, hoy 5%).
- `Orden` con estados de pago y envío, calificaciones, reclamos.
- Facturación de la comisión desde el Code System (ARCA).

## Fase 4 — Ranking y competencias

- Ranking por ventas entregadas y no reembolsadas, compradores únicos.
- Competencias por temporada con bases y condiciones (solo por mérito).
