# Integración con el Code System

El Code System (repo aparte) es la fuente de verdad de pedidos web y ventas del
local. Esta API **no** se conecta a Tienda Nube: recibe del Code System lo que
necesita, y el Code System le consulta los códigos de canje.

Variables del lado del Code System:

```
APP_FIDELIZACION_URL=https://<api>.up.railway.app
APP_FIDELIZACION_SECRETO=<el mismo valor que CODE_SYSTEM_SECRET en la API>
```

## Firma de todas las llamadas

```
X-Timestamp: <segundos Unix>
X-Firma:     hex( HMAC-SHA256( secreto, `${timestamp}.${MÉTODO}.${ruta}.${cuerpo}` ) )
```

- `ruta` es el path sin dominio ni query (ej. `/integraciones/code-system/eventos`).
- `cuerpo` es el JSON exacto que se manda (cadena vacía en un GET).
- La API rechaza timestamps con más de 5 minutos de diferencia.

Helper listo para copiar en el Code System (`src/lib/app-fidelizacion.ts`):

```ts
import { createHmac, randomUUID } from "node:crypto";

const URL_APP = process.env.APP_FIDELIZACION_URL;
const SECRETO = process.env.APP_FIDELIZACION_SECRETO;

async function llamarApp(metodo: "GET" | "POST", ruta: string, cuerpo?: unknown) {
  if (!URL_APP || !SECRETO) return null; // integración apagada
  const texto = cuerpo === undefined ? "" : JSON.stringify(cuerpo);
  const ts = Math.floor(Date.now() / 1000);
  const firma = createHmac("sha256", SECRETO).update(`${ts}.${metodo}.${ruta}.${texto}`).digest("hex");
  const res = await fetch(`${URL_APP}${ruta}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", "X-Timestamp": String(ts), "X-Firma": firma },
    body: texto || undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`App fidelización ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

/** Manda un evento. Reintentar con el MISMO id es seguro (no duplica). */
export function enviarEventoApp(tipo: string, datos: Record<string, unknown>, id: string = randomUUID()) {
  return llamarApp("POST", "/integraciones/code-system/eventos", { id, tipo, datos });
}

export const buscarCanjeApp = (codigo: string) =>
  llamarApp("GET", `/integraciones/code-system/canjes/${encodeURIComponent(codigo)}`);

export const usarCanjeApp = (codigo: string, donde: string) =>
  llamarApp("POST", `/integraciones/code-system/canjes/${encodeURIComponent(codigo)}/usar`, { donde });

export const buscarClientePorQrApp = (codigoQr: string) =>
  llamarApp("GET", `/integraciones/code-system/usuarios/qr/${encodeURIComponent(codigoQr)}`);
```

Conviene encolar los envíos (o reintentar) para no perder eventos si la API
está caída; como son idempotentes, reenviar nunca duplica puntos.

## Eventos

Respuesta: `200 {"ok":true,"resultado":"procesado" | "ya_procesado"}`.
Un error de datos responde `400` con `{"error":{"codigo","mensaje"}}`.

### `pedido.actualizado`

Mandarlo **cada vez** que el Code System recibe un webhook de Tienda Nube
(`order/created`, `order/paid`, `order/cancelled`) o detecta un cambio de envío.
La API calcula el estado y acredita o revierte puntos sola.

Sale de `TnOrder` + `TnCustomer`:

```json
{
  "id": "tn-order-123456789-paid-1732881000",
  "tipo": "pedido.actualizado",
  "datos": {
    "pedidoId": "123456789",          // TnOrder.id
    "numero": 1532,                    // TnOrder.numero
    "email": "ana@mail.com",           // TnCustomer.email  (clave para vincular)
    "documento": "30123456",           // TnCustomer.identificacion (opcional)
    "nombre": "Ana Pérez",             // TnOrder.cliente
    "total": "187500.00",              // TnOrder.total
    "fecha": "2026-11-20T15:00:00Z",   // TnOrder.fecha
    "estado": "open",                  // TnOrder.estado: open | closed | cancelled
    "estadoPago": "paid",              // TnOrder.estadoPago
    "estadoEnvio": "shipped",          // TnOrder.estadoEnvio
    "pagadoEn": "2026-11-20T15:02:00Z",
    "despachadoEn": "2026-11-22T10:00:00Z",
    "canceladoEn": null,
    "urlSeguimiento": "https://..."    // opcional
  }
}
```

Reglas de la API: suma puntos cuando el pago está `paid`; revierte si el pedido
pasa a `cancelled` o el pago a `refunded` / `voided` / `abandoned`.

### `venta_local.registrada`

Al emitir un comprobante en el POS. El cajero identifica al cliente escaneando
el QR de la app (preferido) o cargando su DNI.

```json
{
  "id": "comprobante-<id>",
  "tipo": "venta_local.registrada",
  "datos": {
    "ventaId": "<Comprobante.id>",
    "total": "12000.00",
    "fecha": "2026-11-29T18:00:00Z",
    "local": "Somos",
    "codigoQr": "KFAZ66PCM5",   // si escaneó el QR
    "documento": "30123456"     // si no, el docNro del Cliente
  }
}
```

### `venta_local.anulada`

Al emitir la nota de crédito total de una venta: `{ "ventaId": "<Comprobante.id>" }`.

## Canjes (cupones de premios)

El cliente ve un código como `U8GM-F9GG` en la app.

- `GET /integraciones/code-system/canjes/:codigo` → premio, tipo, valor,
  cliente, `usable` (true si está emitido y no venció).
- `POST /integraciones/code-system/canjes/:codigo/usar` con `{"donde":"LOCAL Somos"}`
  → lo marca usado. Un segundo uso responde `409`.

En el POS: botón "Aplicar canje" → buscar → si `usable`, aplicar el descuento
como un `Cupon` del Code System → al confirmar la venta, `usar`.
En la web: crear en Tienda Nube un cupón de un solo uso con el mismo código al
canjear (pendiente de definir: requiere permiso de escritura de cupones en TN).

## Identificar al cliente por QR en el POS

`GET /integraciones/code-system/usuarios/qr/:codigoQr` → `{id, nombre, documento, email, plan}`.
Sirve para mostrarle al cajero a quién se le van a sumar los puntos.
