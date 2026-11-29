// Carga datos de ejemplo para ver la app con contenido (solo desarrollo).
//   npm run demo -w @app/api -- tu@mail.com
// Crea la cuenta si no existe, le carga dos pedidos web pagados y deja los
// puntos disponibles al instante (sin los días de espera).
import { codigoLegible } from "../src/lib/cripto";
import { prisma } from "../src/lib/prisma";
import { procesarPedido } from "../src/servicios/pedidos";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    console.error("Uso: npm run demo -w @app/api -- tu@mail.com");
    process.exitCode = 1;
    return;
  }
  if (process.env.NODE_ENV === "production") throw new Error("No usar en producción");

  const usuario = await prisma.usuario.upsert({
    where: { email },
    create: { email, codigoQr: codigoLegible(10) },
    update: {},
  });
  const sufijo = Date.now().toString().slice(-6);
  const hace = (dias: number) => new Date(Date.now() - dias * 24 * 3600 * 1000);

  await procesarPedido({
    pedidoId: `demo-${sufijo}-1`,
    numero: 1532,
    email,
    total: "187500",
    fecha: hace(9),
    estadoPago: "paid",
    estadoEnvio: "shipped",
    despachadoEn: hace(7),
    urlSeguimiento: "https://www.correoargentino.com.ar/",
  });
  await procesarPedido({
    pedidoId: `demo-${sufijo}-2`,
    numero: 1547,
    email,
    total: "42300",
    fecha: hace(2),
    estadoPago: "paid",
  });
  await prisma.lotePuntos.updateMany({
    where: { usuarioId: usuario.id },
    data: { disponibleDesde: new Date() },
  });
  console.log(`Listo: ${email} tiene 2 pedidos y sus puntos disponibles.`);
}

main().finally(() => prisma.$disconnect());
