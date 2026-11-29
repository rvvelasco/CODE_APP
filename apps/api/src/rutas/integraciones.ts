import { Hono } from "hono";
import { z } from "zod";
import { requiereFirmaCodeSystem, type EntornoFirmado } from "../lib/firma";
import { noEncontrado } from "../lib/errores";
import { prisma } from "../lib/prisma";
import { validar } from "../lib/validar";
import { buscarCanje, marcarCanjeUsado } from "../servicios/canjes";
import { esquemaEvento, recibirEvento } from "../servicios/eventos";

// Llamadas servidor a servidor desde el Code System, firmadas con HMAC.
// Contrato completo en docs/INTEGRACION-CODE-SYSTEM.md.

function json(cuerpo: string): unknown {
  try {
    return JSON.parse(cuerpo);
  } catch {
    return null;
  }
}

export const rutasIntegraciones = new Hono<EntornoFirmado>()
  .use(requiereFirmaCodeSystem)
  .post("/code-system/eventos", async (c) => {
    const evento = validar(esquemaEvento, json(c.get("cuerpoCrudo")));
    const resultado = await recibirEvento(evento);
    return c.json({ ok: true, resultado });
  })
  // El cajero escanea el QR de la app: el POS confirma a quién le suma puntos.
  .get("/code-system/usuarios/qr/:codigo", async (c) => {
    const u = await prisma.usuario.findUnique({
      where: { codigoQr: c.req.param("codigo").toUpperCase() },
      select: { id: true, nombre: true, documento: true, email: true, plan: true },
    });
    if (!u) throw noEncontrado("Usuario");
    return c.json(u);
  })
  .get("/code-system/canjes/:codigo", async (c) => c.json(await buscarCanje(c.req.param("codigo"))))
  .post("/code-system/canjes/:codigo/usar", async (c) => {
    const { donde } = validar(
      z.object({ donde: z.string().trim().min(1).max(100) }),
      json(c.get("cuerpoCrudo")),
    );
    return c.json(await marcarCanjeUsado(c.req.param("codigo"), donde));
  });
