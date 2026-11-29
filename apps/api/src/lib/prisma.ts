import { PrismaClient, Prisma } from "@prisma/client";

export const prisma = new PrismaClient();

/** Cliente de Prisma dentro de una transacción interactiva. */
export type Tx = Prisma.TransactionClient;

/**
 * Bloquea la fila del usuario hasta el final de la transacción. Todas las
 * operaciones que tocan su saldo de puntos pasan por acá, así dos canjes
 * simultáneos no pueden gastar los mismos puntos.
 */
export async function bloquearUsuario(tx: Tx, usuarioId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Usuario" WHERE id = ${usuarioId} FOR UPDATE`;
}
