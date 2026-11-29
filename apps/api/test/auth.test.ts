import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ultimoCodigoConsola } from "../src/lib/mail";
import { prisma } from "../src/lib/prisma";
import { api, limpiarBase, login } from "./ayuda";

beforeEach(limpiarBase);
afterAll(() => prisma.$disconnect());

describe("login por código de mail", () => {
  it("crea la cuenta al verificar el código y abre sesión", async () => {
    expect((await api("POST", "/auth/codigo", { cuerpo: { email: "Ana@Mail.com" } })).status).toBe(200);
    const codigo = ultimoCodigoConsola.get("ana@mail.com")!;
    expect(codigo).toMatch(/^\d{6}$/);

    const r = await api("POST", "/auth/verificar", { cuerpo: { email: "ana@mail.com", codigo } });
    expect(r.status).toBe(200);
    expect(r.json.nuevo).toBe(true);
    expect(r.json.usuario.email).toBe("ana@mail.com");
    expect(r.json.usuario.rol).toBe("USUARIO");

    const me = await api("GET", "/me", { token: r.json.token });
    expect(me.status).toBe(200);
    expect(me.json.codigoQr).toHaveLength(10);
  });

  it("rechaza un código incorrecto y lo bloquea después de 5 intentos", async () => {
    await api("POST", "/auth/codigo", { cuerpo: { email: "ana@mail.com" } });
    const bueno = ultimoCodigoConsola.get("ana@mail.com")!;
    const malo = bueno === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      const r = await api("POST", "/auth/verificar", { cuerpo: { email: "ana@mail.com", codigo: malo } });
      expect(r.json.error.codigo).toBe("CODIGO_INCORRECTO");
    }
    const r = await api("POST", "/auth/verificar", { cuerpo: { email: "ana@mail.com", codigo: bueno } });
    expect(r.json.error.codigo).toBe("CODIGO_VENCIDO");
  });

  it("limita los códigos por hora", async () => {
    for (let i = 0; i < 5; i++) await api("POST", "/auth/codigo", { cuerpo: { email: "ana@mail.com" } });
    const r = await api("POST", "/auth/codigo", { cuerpo: { email: "ana@mail.com" } });
    expect(r.status).toBe(429);
  });

  it("da rol ADMIN a los mails configurados", async () => {
    const token = await login("admin@tienda.com");
    expect((await api("GET", "/me", { token })).json.rol).toBe("ADMIN");
    expect((await api("GET", "/admin/config", { token })).status).toBe(200);
  });

  it("un usuario común no entra al admin", async () => {
    const token = await login("ana@mail.com");
    expect((await api("GET", "/admin/config", { token })).status).toBe(403);
  });

  it("cerrar sesión invalida el token", async () => {
    const token = await login("ana@mail.com");
    await api("POST", "/auth/salir", { token });
    expect((await api("GET", "/me", { token })).status).toBe(401);
  });

  it("el documento no puede estar en dos cuentas", async () => {
    const a = await login("ana@mail.com");
    const b = await login("beto@mail.com");
    expect((await api("PATCH", "/me", { token: a, cuerpo: { documento: "30.123.456" } })).json.documento).toBe(
      "30123456",
    );
    const r = await api("PATCH", "/me", { token: b, cuerpo: { documento: "30123456" } });
    expect(r.status).toBe(409);
  });

  it("eliminar la cuenta borra los datos y deja el pedido sin dueño", async () => {
    const token = await login("ana@mail.com");
    const me = (await api("GET", "/me", { token })).json;
    await prisma.pedido.create({
      data: { tnId: "1", total: "1000", fecha: new Date(), estado: "PAGADO", usuarioId: me.id, email: "ana@mail.com" },
    });
    expect((await api("DELETE", "/me", { token })).status).toBe(200);
    expect(await prisma.usuario.count()).toBe(0);
    expect((await prisma.pedido.findFirstOrThrow()).usuarioId).toBeNull();
    expect((await api("GET", "/me", { token })).status).toBe(401);
  });
});
