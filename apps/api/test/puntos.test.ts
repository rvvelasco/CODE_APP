import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { vencerCanjes } from "../src/servicios/canjes";
import { vencerLotes } from "../src/servicios/puntos";
import { api, codeSystem, eventoPedido, eventoVentaLocal, limpiarBase, login, sinEspera } from "./ayuda";

beforeEach(limpiarBase);
afterAll(() => prisma.$disconnect());

const EVENTOS = "/integraciones/code-system/eventos";

async function puntos(token: string) {
  return (await api("GET", "/me/puntos", { token })).json;
}

async function premio(datos: { costoPuntos: number; soloPremium?: boolean; stock?: number }) {
  return prisma.premio.create({
    data: { nombre: "Cupón", tipo: "CUPON_PORCENTAJE", valor: 10, ...datos },
  });
}

describe("firma del Code System", () => {
  it("rechaza firmas inválidas y timestamps viejos", async () => {
    const malo = await api("POST", EVENTOS, { cuerpo: eventoPedido({ pedidoId: "1", total: 1000 }) });
    expect(malo.status).toBe(401);
    const viejo = await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", total: 1000 }), Math.floor(Date.now() / 1000) - 600);
    expect(viejo.json.error.codigo).toBe("FIRMA_VENCIDA");
  });
});

describe("compras web", () => {
  it("un pedido pagado suma puntos pendientes y después disponibles", async () => {
    const token = await login("ana@mail.com");
    const r = await codeSystem("POST", EVENTOS, eventoPedido({
      pedidoId: "500", numero: 1001, email: "ANA@mail.com", total: "45999.90", estadoPago: "paid",
    }));
    expect(r.json.resultado).toBe("procesado");

    const p = await puntos(token);
    expect(p.pendientes).toBe(45);
    expect(p.disponibles).toBe(0);

    // Pasan los días de espera.
    await prisma.lotePuntos.updateMany({ data: { disponibleDesde: new Date(Date.now() - 1000) } });
    const despues = await puntos(token);
    expect(despues.disponibles).toBe(45);
    expect(despues.pendientes).toBe(0);

    const pedidos = (await api("GET", "/me/pedidos", { token })).json;
    expect(pedidos[0]).toMatchObject({ numero: 1001, estado: "PAGADO", puntos: 45 });
  });

  it("no acredita dos veces el mismo pedido ni el mismo evento", async () => {
    const token = await login("ana@mail.com");
    const evento = eventoPedido({ pedidoId: "500", email: "ana@mail.com", total: 10000, estadoPago: "paid" });
    await codeSystem("POST", EVENTOS, evento);
    expect((await codeSystem("POST", EVENTOS, evento)).json.resultado).toBe("ya_procesado");
    // Mismo pedido, evento nuevo (por ejemplo, se despachó).
    await codeSystem("POST", EVENTOS, eventoPedido({
      pedidoId: "500", email: "ana@mail.com", total: 10000, estadoPago: "paid", estadoEnvio: "shipped",
    }));
    expect((await puntos(token)).pendientes).toBe(10);
    const pedidos = (await api("GET", "/me/pedidos", { token })).json;
    expect(pedidos[0].estado).toBe("DESPACHADO");
  });

  it("un pedido sin pagar no suma y uno cancelado revierte", async () => {
    const token = await login("ana@mail.com");
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "7", email: "ana@mail.com", total: 20000, estadoPago: "pending" }));
    expect((await puntos(token)).pendientes).toBe(0);
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "7", email: "ana@mail.com", total: 20000, estadoPago: "paid" }));
    expect((await puntos(token)).pendientes).toBe(20);
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "7", email: "ana@mail.com", total: 20000, estadoPago: "paid", estado: "cancelled" }));
    expect((await puntos(token)).pendientes).toBe(0);
    const movs = (await api("GET", "/me/puntos/movimientos", { token })).json;
    expect(movs.map((m: { tipo: string }) => m.tipo)).toEqual(["REVERSION", "ACREDITACION"]);
  });

  it("al registrarse se vinculan los pedidos previos con ese mail", async () => {
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "nueva@mail.com", total: 30000, estadoPago: "paid" }));
    // Pedido viejo: se vincula pero no suma (fuera de los 90 días retroactivos).
    await codeSystem("POST", EVENTOS, eventoPedido({
      pedidoId: "2", email: "nueva@mail.com", total: 99000, estadoPago: "paid",
      fecha: new Date(Date.now() - 200 * 24 * 3600 * 1000).toISOString(),
    }));
    const token = await login("nueva@mail.com");
    expect((await puntos(token)).pendientes).toBe(30);
    expect((await api("GET", "/me/pedidos", { token })).json).toHaveLength(2);
  });

  it("la cuenta paga multiplica los puntos", async () => {
    const token = await login("ana@mail.com");
    await prisma.usuario.update({ where: { email: "ana@mail.com" }, data: { plan: "PREMIUM" } });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "9", email: "ana@mail.com", total: 10000, estadoPago: "paid" }));
    expect((await puntos(token)).pendientes).toBe(15);
  });
});

describe("compras en el local", () => {
  it("suma por QR, por documento, y revierte si se anula", async () => {
    const token = await login("ana@mail.com");
    const me = (await api("GET", "/me", { token })).json;
    await api("PATCH", "/me", { token, cuerpo: { documento: "30123456" } });

    const qr = await codeSystem("GET", `/integraciones/code-system/usuarios/qr/${me.codigoQr.toLowerCase()}`);
    expect(qr.json.email).toBe("ana@mail.com");

    await codeSystem("POST", EVENTOS, eventoVentaLocal({ ventaId: "v1", total: 12000, local: "Somos", codigoQr: me.codigoQr }));
    await codeSystem("POST", EVENTOS, eventoVentaLocal({ ventaId: "v2", total: 8000, local: "Dulce", documento: "30.123.456" }));
    expect((await puntos(token)).pendientes).toBe(20);

    await codeSystem("POST", EVENTOS, eventoVentaLocal({ ventaId: "v1" }, "venta_local.anulada"));
    expect((await puntos(token)).pendientes).toBe(8);
  });

  it("no suma si la config lo apaga", async () => {
    const admin = await login("admin@tienda.com");
    await api("PUT", "/admin/config", { token: admin, cuerpo: { puntosEnLocal: false } });
    const token = await login("ana@mail.com");
    await api("PATCH", "/me", { token, cuerpo: { documento: "30123456" } });
    await codeSystem("POST", EVENTOS, eventoVentaLocal({ ventaId: "v1", total: 12000, documento: "30123456" }));
    expect((await puntos(token)).pendientes).toBe(0);
  });
});

describe("canjes", () => {
  it("canjea, el Code System lo valida y lo marca usado una sola vez", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 100, stock: 5 });

    const sinPuntos = await api("POST", `/premios/${p.id}/canjear`, { token });
    expect(sinPuntos.json.error.codigo).toBe("PUNTOS_INSUFICIENTES");

    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 150000, estadoPago: "paid" }));
    const canje = await api("POST", `/premios/${p.id}/canjear`, { token });
    expect(canje.status).toBe(201);
    expect(canje.json.codigo).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect((await puntos(token)).disponibles).toBe(50);
    expect((await prisma.premio.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(4);

    const ruta = `/integraciones/code-system/canjes/${canje.json.codigo}`;
    expect((await codeSystem("GET", ruta)).json.usable).toBe(true);
    expect((await codeSystem("POST", `${ruta}/usar`, { donde: "LOCAL Somos" })).json.estado).toBe("USADO");
    expect((await codeSystem("POST", `${ruta}/usar`, { donde: "WEB" })).status).toBe(409);
  });

  it("anular un canje devuelve los puntos y el stock", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 100, stock: 1 });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 100000, estadoPago: "paid" }));
    const canje = (await api("POST", `/premios/${p.id}/canjear`, { token })).json;
    expect((await api("GET", "/premios", { token })).json).toHaveLength(0); // sin stock no se lista

    expect((await api("POST", `/admin/canjes/${canje.codigo}/anular`, { token: admin })).status).toBe(200);
    expect((await puntos(token)).disponibles).toBe(100);
    expect((await prisma.premio.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(1);
  });

  it("dos canjes simultáneos no gastan los mismos puntos", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 100 });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 150000, estadoPago: "paid" }));
    const [a, b] = await Promise.all([
      api("POST", `/premios/${p.id}/canjear`, { token }),
      api("POST", `/premios/${p.id}/canjear`, { token }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect((await puntos(token)).disponibles).toBe(50);
  });

  it("los premios solo para cuentas pagas se rechazan a las gratis", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 10, soloPremium: true });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 50000, estadoPago: "paid" }));
    expect((await api("POST", `/premios/${p.id}/canjear`, { token })).json.error.codigo).toBe("SOLO_PREMIUM");
  });

  it("si se cancela una compra ya canjeada queda deuda y la próxima compra la salda", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 100 });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 100000, estadoPago: "paid" }));
    await api("POST", `/premios/${p.id}/canjear`, { token });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 100000, estadoPago: "refunded" }));
    expect(await puntos(token)).toMatchObject({ disponibles: 0, deuda: 100 });

    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "2", email: "ana@mail.com", total: 130000, estadoPago: "paid" }));
    expect(await puntos(token)).toMatchObject({ disponibles: 30, deuda: 0 });
  });
});

describe("vencimientos (job diario)", () => {
  it("vencen los puntos viejos y los canjes sin usar devuelven puntos", async () => {
    const admin = await login("admin@tienda.com");
    await sinEspera(admin);
    const token = await login("ana@mail.com");
    const p = await premio({ costoPuntos: 30 });
    await codeSystem("POST", EVENTOS, eventoPedido({ pedidoId: "1", email: "ana@mail.com", total: 100000, estadoPago: "paid" }));
    await api("POST", `/premios/${p.id}/canjear`, { token });

    await prisma.canje.updateMany({ data: { venceEn: new Date(Date.now() - 1000) } });
    expect(await vencerCanjes()).toBe(1);
    expect((await puntos(token)).disponibles).toBe(100);

    await prisma.lotePuntos.updateMany({ data: { venceEn: new Date(Date.now() - 1000) } });
    expect(await vencerLotes()).toBe(100);
    expect((await puntos(token)).disponibles).toBe(0);
  });

  it("ajustes del admin suman y restan", async () => {
    const admin = await login("admin@tienda.com");
    const token = await login("ana@mail.com");
    const me = (await api("GET", "/me", { token })).json;
    const r = await api("POST", `/admin/usuarios/${me.id}/ajuste`, {
      token: admin, cuerpo: { puntos: 50, motivo: "Compensación por demora" },
    });
    expect(r.json.disponibles).toBe(50);
    const r2 = await api("POST", `/admin/usuarios/${me.id}/ajuste`, {
      token: admin, cuerpo: { puntos: -80, motivo: "Corrección" },
    });
    expect(r2.json).toMatchObject({ disponibles: 0, deuda: 30 });
  });
});
