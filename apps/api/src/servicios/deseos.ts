import { ETIQUETA_ESTADO_DESEO, type DeseoDTO, type EstadoDeseo } from "@app/shared";
import type { Deseo } from "@prisma/client";
import { ErrorApp, noEncontrado } from "../lib/errores";
import { notificar } from "../lib/push";
import { prisma } from "../lib/prisma";
import { obtenerConfig } from "./config";

function dto(d: Deseo, usuarioId: string, votados: Set<string>): DeseoDTO {
  return {
    id: d.id,
    titulo: d.titulo,
    descripcion: d.descripcion,
    urlReferencia: d.urlReferencia,
    estado: d.estado as EstadoDeseo,
    etiquetaEstado: ETIQUETA_ESTADO_DESEO[d.estado as EstadoDeseo] ?? d.estado,
    votos: d.votos,
    votadoPorMi: votados.has(d.id),
    esMio: d.usuarioId === usuarioId,
    creadoEn: d.creadoEn.toISOString(),
  };
}

export async function listarDeseos(
  usuarioId: string,
  orden: "votos" | "recientes",
): Promise<DeseoDTO[]> {
  const deseos = await prisma.deseo.findMany({
    where: { estado: { not: "DESCARTADO" } },
    orderBy: orden === "votos" ? [{ votos: "desc" }, { creadoEn: "desc" }] : [{ creadoEn: "desc" }],
    take: 100,
  });
  const votos = await prisma.deseoVoto.findMany({
    where: { usuarioId, deseoId: { in: deseos.map((d) => d.id) } },
    select: { deseoId: true },
  });
  const votados = new Set(votos.map((v) => v.deseoId));
  return deseos.map((d) => dto(d, usuarioId, votados));
}

export async function crearDeseo(
  usuarioId: string,
  datos: { titulo: string; descripcion?: string | null; urlReferencia?: string | null },
): Promise<DeseoDTO> {
  const config = await obtenerConfig();
  const hoy = await prisma.deseo.count({
    where: { usuarioId, creadoEn: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });
  if (hoy >= config.maxDeseosPorDia) {
    throw new ErrorApp(429, "DEMASIADOS_DESEOS", "Llegaste al máximo de sugerencias por hoy.");
  }
  // Quien sugiere, vota su propia sugerencia.
  const deseo = await prisma.deseo.create({
    data: {
      usuarioId,
      titulo: datos.titulo.trim(),
      descripcion: datos.descripcion?.trim() || null,
      urlReferencia: datos.urlReferencia || null,
      votos: 1,
      votosDetalle: { create: { usuarioId } },
    },
  });
  return dto(deseo, usuarioId, new Set([deseo.id]));
}

export async function votar(usuarioId: string, deseoId: string, voto: boolean): Promise<DeseoDTO> {
  const deseo = await prisma.deseo.findUnique({ where: { id: deseoId } });
  if (!deseo) throw noEncontrado("Sugerencia");
  await prisma.$transaction(async (tx) => {
    const existe = await tx.deseoVoto.findUnique({
      where: { deseoId_usuarioId: { deseoId, usuarioId } },
    });
    if (voto && !existe) {
      await tx.deseoVoto.create({ data: { deseoId, usuarioId } });
      await tx.deseo.update({ where: { id: deseoId }, data: { votos: { increment: 1 } } });
    } else if (!voto && existe) {
      await tx.deseoVoto.delete({ where: { deseoId_usuarioId: { deseoId, usuarioId } } });
      await tx.deseo.update({ where: { id: deseoId }, data: { votos: { decrement: 1 } } });
    }
  });
  const actualizado = await prisma.deseo.findUniqueOrThrow({ where: { id: deseoId } });
  return dto(actualizado, usuarioId, voto ? new Set([deseoId]) : new Set());
}

/** El admin cambia el estado; si llegó el producto, se avisa a todos los que lo votaron. */
export async function cambiarEstadoDeseo(deseoId: string, estado: EstadoDeseo): Promise<void> {
  const deseo = await prisma.deseo.findUnique({ where: { id: deseoId } });
  if (!deseo) throw noEncontrado("Sugerencia");
  await prisma.deseo.update({ where: { id: deseoId }, data: { estado } });
  if (estado === "CONSEGUIDO" && deseo.estado !== "CONSEGUIDO") {
    const votantes = await prisma.deseoVoto.findMany({ where: { deseoId }, select: { usuarioId: true } });
    notificar(
      votantes.map((v) => v.usuarioId),
      {
        titulo: "¡Llegó lo que pediste!",
        cuerpo: `"${deseo.titulo}" ya está disponible.`,
        datos: { tipo: "deseo", id: deseoId },
      },
    );
  }
}
