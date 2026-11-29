# Decisiones pendientes y supuestos

El código ya funciona con los supuestos de abajo. Casi todos se cambian desde
`PUT /admin/config` sin tocar código; los demás indican dónde cambiarlos.

## Preguntas abiertas con el cliente

| # | Pregunta | Supuesto actual | Dónde se cambia |
|---|---|---|---|
| 1 | ¿Quién es el titular legal de la app y de lo que se cobra? (hay dos emisores) | Sin definir. Bloquea las cuentas de Apple/Google y la Fase 3 | Cuentas de las tiendas, `app.json` (`bundleIdentifier`) |
| 2 | Precio de la suscripción y ¿5% de comisión fijo? | Comisión 5% (aún no se usa) | `comisionMarketplacePct` en config |
| 3 | ¿Cuántos puntos por cada peso? ¿Vencen? | 1 punto cada $1.000; vencen a los 12 meses | `pesosPorPunto`, `mesesVencimiento` (0 = no vencen) |
| 4 | ¿Los puntos se suman también en el local? | Sí, por QR de la app o por DNI | `puntosEnLocal` |
| 5 | ¿Quién se encarga de los envíos del marketplace? | Sin definir (Fase 3) | — |
| 6 | ¿La suscripción dentro de la app pasa por Apple/Google? | Sin definir (Fase 2) | — |

## Otros supuestos tomados en el código

- **Días de espera:** los puntos quedan pendientes 14 días (cubre cancelaciones
  y el botón de arrepentimiento). `diasPendiente`.
- **Niveles:** Bronce (0), Plata (300 puntos en 12 meses, x1.1), Oro (1.000, x1.25). `niveles`.
- **Cuenta paga:** x1.5 puntos por compra. `multiplicadorPremium`.
- **Pedidos anteriores al registro:** suman los de los últimos 90 días. `diasRetroactivos`.
- **Canjes:** vencen a los 30 días; si vencen sin usar, **se devuelven los puntos**
  (`vencerCanjes` en `apps/api/src/servicios/canjes.ts`). `diasValidezCanje`.
- **Identificación:** pedidos web por **mail verificado** (nunca solo por DNI,
  para que nadie se quede con puntos ajenos). En el local, por QR o DNI; el DNI
  es único por cuenta.
- **Cancelación después de canjear:** lo ya usado queda como deuda y se descuenta
  de las próximas compras (no se anula el canje ya usado).
- **Ajuste negativo mayor al saldo:** la diferencia queda como deuda.
- **Lista de deseos:** máximo 5 sugerencias por persona por día. `maxDeseosPorDia`.
- **Nombre e identificadores de la app:** "Fidelización", `com.cliente.fidelizacion`
  (provisorios, en `apps/mobile/app.json`).
- **Color de acento:** `#A8395F` (provisorio, en `apps/mobile/src/constants/theme.ts`).

## Riesgo a resolver antes de la Fase 2

Apple y Google exigen su propio sistema de pago para contenido digital
(los cursos lo son). Según casos reportados, Apple pide que la suscripción
también se pueda comprar dentro de la app aunque se venda por la web. Las
compras de bijou del marketplace sí pueden ir por Mercado Pago (bienes físicos).
