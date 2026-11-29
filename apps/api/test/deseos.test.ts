import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { api, limpiarBase, login } from "./ayuda";

beforeEach(limpiarBase);
afterAll(() => prisma.$disconnect());

describe("lista de deseos", () => {
  it("crear, votar, quitar voto y ordenar por votos", async () => {
    const ana = await login("ana@mail.com");
    const beto = await login("beto@mail.com");

    const a = (await api("POST", "/deseos", { token: ana, cuerpo: { titulo: "Dijes de acero quirúrgico" } })).json;
    const b = (await api("POST", "/deseos", { token: beto, cuerpo: { titulo: "Hilo encerado de colores" } })).json;
    expect(a.votos).toBe(1);
    expect(a.votadoPorMi).toBe(true);

    expect((await api("POST", `/deseos/${b.id}/voto`, { token: ana })).json.votos).toBe(2);
    // Votar dos veces no suma.
    expect((await api("POST", `/deseos/${b.id}/voto`, { token: ana })).json.votos).toBe(2);

    const lista = (await api("GET", "/deseos", { token: ana })).json;
    expect(lista.map((d: { titulo: string }) => d.titulo)).toEqual([
      "Hilo encerado de colores",
      "Dijes de acero quirúrgico",
    ]);
    expect(lista[0]).toMatchObject({ votadoPorMi: true, esMio: false });

    expect((await api("DELETE", `/deseos/${b.id}/voto`, { token: ana })).json.votos).toBe(1);
  });

  it("valida los datos y limita las sugerencias por día", async () => {
    const ana = await login("ana@mail.com");
    expect((await api("POST", "/deseos", { token: ana, cuerpo: { titulo: "ab" } })).status).toBe(400);
    for (let i = 0; i < 5; i++) {
      await api("POST", "/deseos", { token: ana, cuerpo: { titulo: `Producto ${i}` } });
    }
    expect((await api("POST", "/deseos", { token: ana, cuerpo: { titulo: "Uno más" } })).status).toBe(429);
  });

  it("el admin marca una sugerencia como conseguida", async () => {
    const admin = await login("admin@tienda.com");
    const ana = await login("ana@mail.com");
    const d = (await api("POST", "/deseos", { token: ana, cuerpo: { titulo: "Mostacillas checas" } })).json;
    expect((await api("PATCH", `/admin/deseos/${d.id}`, { token: ana, cuerpo: { estado: "CONSEGUIDO" } })).status).toBe(403);
    expect((await api("PATCH", `/admin/deseos/${d.id}`, { token: admin, cuerpo: { estado: "CONSEGUIDO" } })).status).toBe(200);
    const lista = (await api("GET", "/deseos", { token: ana })).json;
    expect(lista[0]).toMatchObject({ estado: "CONSEGUIDO", etiquetaEstado: "Llegó" });
  });
});
