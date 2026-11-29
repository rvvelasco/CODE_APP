import type { Usuario } from "@prisma/client";
import { codigoLegible, codigoNumerico, sha256, tokenAleatorio } from "../lib/cripto";
import { ErrorApp } from "../lib/errores";
import { enviarCodigoLogin } from "../lib/mail";
import { prisma } from "../lib/prisma";
import { env } from "../env";
import { vincularPedidosPorEmail } from "./pedidos";

const MINUTOS_VALIDEZ_CODIGO = 10;
const MAX_INTENTOS_CODIGO = 5;
const MAX_CODIGOS_POR_HORA = 5;
const DIAS_SESION = 180;

function hashCodigo(email: string, codigo: string): string {
  return sha256(`${env.authSecret}:${email}:${codigo}`);
}

/** Paso 1 del login: manda un código de 6 dígitos al mail. */
export async function solicitarCodigo(email: string): Promise<void> {
  const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000);
  const recientes = await prisma.codigoLogin.count({
    where: { email, creadoEn: { gte: haceUnaHora } },
  });
  if (recientes >= MAX_CODIGOS_POR_HORA) {
    throw new ErrorApp(429, "DEMASIADOS_CODIGOS", "Pediste muchos códigos. Probá de nuevo en un rato.");
  }
  const codigo = codigoNumerico(6);
  await prisma.codigoLogin.create({
    data: {
      email,
      codigoHash: hashCodigo(email, codigo),
      expiraEn: new Date(Date.now() + MINUTOS_VALIDEZ_CODIGO * 60 * 1000),
    },
  });
  await enviarCodigoLogin(email, codigo);
}

/**
 * Paso 2 del login: valida el código. Si el mail es nuevo crea la cuenta (el
 * mail queda verificado por haber recibido el código) y le vincula los pedidos
 * web que haya hecho con ese mail.
 */
export async function verificarCodigo(
  email: string,
  codigo: string,
): Promise<{ token: string; usuario: Usuario; nuevo: boolean }> {
  const pendiente = await prisma.codigoLogin.findFirst({
    where: { email, usadoEn: null, expiraEn: { gt: new Date() } },
    orderBy: { creadoEn: "desc" },
  });
  if (!pendiente || pendiente.intentos >= MAX_INTENTOS_CODIGO) {
    throw new ErrorApp(400, "CODIGO_VENCIDO", "El código venció. Pedí uno nuevo.");
  }
  if (pendiente.codigoHash !== hashCodigo(email, codigo)) {
    await prisma.codigoLogin.update({
      where: { id: pendiente.id },
      data: { intentos: { increment: 1 } },
    });
    throw new ErrorApp(400, "CODIGO_INCORRECTO", "El código no es correcto.");
  }
  await prisma.codigoLogin.update({ where: { id: pendiente.id }, data: { usadoEn: new Date() } });

  const esAdmin = env.adminEmails.includes(email);
  let usuario = await prisma.usuario.findUnique({ where: { email } });
  const nuevo = !usuario;
  if (!usuario) {
    usuario = await prisma.usuario.create({
      data: { email, codigoQr: codigoLegible(10), rol: esAdmin ? "ADMIN" : "USUARIO" },
    });
  } else if (esAdmin && usuario.rol !== "ADMIN") {
    usuario = await prisma.usuario.update({ where: { id: usuario.id }, data: { rol: "ADMIN" } });
  }

  await vincularPedidosPorEmail(usuario.id, email);

  const token = tokenAleatorio();
  await prisma.sesion.create({
    data: {
      usuarioId: usuario.id,
      tokenHash: sha256(token),
      expiraEn: new Date(Date.now() + DIAS_SESION * 24 * 60 * 60 * 1000),
    },
  });
  return { token, usuario, nuevo };
}

/** Usuario dueño de un token de sesión vigente, o null. */
export async function usuarioDeToken(token: string): Promise<Usuario | null> {
  const sesion = await prisma.sesion.findUnique({
    where: { tokenHash: sha256(token) },
    include: { usuario: true },
  });
  if (!sesion || sesion.expiraEn <= new Date()) return null;
  // Registrar el uso como mucho una vez por hora, para no escribir en cada request.
  if (Date.now() - sesion.ultimoUsoEn.getTime() > 60 * 60 * 1000) {
    await prisma.sesion.update({ where: { id: sesion.id }, data: { ultimoUsoEn: new Date() } });
  }
  return sesion.usuario;
}

export async function cerrarSesion(token: string): Promise<void> {
  await prisma.sesion.deleteMany({ where: { tokenHash: sha256(token) } });
}

/**
 * Elimina la cuenta (Apple exige que se pueda hacer desde la app). Se borran
 * los datos personales y el historial de puntos; los pedidos quedan sin dueño
 * porque son registros comerciales de la tienda.
 */
export async function eliminarCuenta(usuarioId: string): Promise<void> {
  await prisma.$transaction([
    prisma.pedido.updateMany({ where: { usuarioId }, data: { usuarioId: null } }),
    prisma.ventaLocal.updateMany({ where: { usuarioId }, data: { usuarioId: null } }),
    prisma.usuario.delete({ where: { id: usuarioId } }),
  ]);
}
