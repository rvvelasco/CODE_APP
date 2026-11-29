// Datos base: configuración por defecto y premios de ejemplo.
import { CONFIG_POR_DEFECTO } from "@app/shared";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.configuracion.upsert({
    where: { id: 1 },
    create: { id: 1, datos: { ...CONFIG_POR_DEFECTO } as unknown as Prisma.InputJsonValue },
    update: {},
  });

  if ((await prisma.premio.count()) === 0) {
    await prisma.premio.createMany({
      data: [
        { nombre: "10% de descuento", descripcion: "En tu próxima compra web o en el local.", costoPuntos: 100, tipo: "CUPON_PORCENTAJE", valor: 10, orden: 1 },
        { nombre: "$5.000 de descuento", descripcion: "Para compras desde $20.000.", costoPuntos: 250, tipo: "CUPON_MONTO", valor: 5000, orden: 2 },
        { nombre: "Kit sorpresa de insumos", descripcion: "Se retira en el local.", costoPuntos: 500, tipo: "PRODUCTO", stock: 20, orden: 3 },
        { nombre: "20% de descuento", descripcion: "Exclusivo para cuentas con suscripción.", costoPuntos: 200, tipo: "CUPON_PORCENTAJE", valor: 20, soloPremium: true, orden: 4 },
      ],
    });
  }
  console.log("Seed listo");
}

main().finally(() => prisma.$disconnect());
