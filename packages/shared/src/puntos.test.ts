import { describe, expect, it } from "vitest";
import {
  CONFIG_POR_DEFECTO,
  calcularPuntos,
  fechaDisponible,
  fechaVencimiento,
  nivelPara,
  proximoNivel,
} from "./puntos";

const config = CONFIG_POR_DEFECTO;

describe("calcularPuntos", () => {
  it("da 1 punto cada $1.000 y redondea hacia abajo", () => {
    expect(calcularPuntos(45999, { config, plan: "GRATIS" })).toBe(45);
    expect(calcularPuntos("1000", { config, plan: "GRATIS" })).toBe(1);
    expect(calcularPuntos(999.99, { config, plan: "GRATIS" })).toBe(0);
  });

  it("aplica el multiplicador de la cuenta paga y el del nivel", () => {
    expect(calcularPuntos(10000, { config, plan: "PREMIUM" })).toBe(15);
    const oro = { nombre: "Oro", desde: 1000, multiplicador: 1.25 };
    // 10 * 1.5 * 1.25 = 18.75 -> 18
    expect(calcularPuntos(10000, { config, plan: "PREMIUM", nivel: oro })).toBe(18);
  });

  it("no da puntos con totales inválidos", () => {
    expect(calcularPuntos(0, { config, plan: "GRATIS" })).toBe(0);
    expect(calcularPuntos(-5000, { config, plan: "GRATIS" })).toBe(0);
    expect(calcularPuntos(5000, { config: { ...config, pesosPorPunto: 0 }, plan: "GRATIS" })).toBe(0);
  });
});

describe("niveles", () => {
  it("elige el nivel más alto alcanzado", () => {
    expect(nivelPara(0, config.niveles).nombre).toBe("Bronce");
    expect(nivelPara(300, config.niveles).nombre).toBe("Plata");
    expect(nivelPara(5000, config.niveles).nombre).toBe("Oro");
  });

  it("calcula cuánto falta para el próximo", () => {
    expect(proximoNivel(250, config.niveles)).toEqual({
      nivel: config.niveles[1],
      faltan: 50,
    });
    expect(proximoNivel(1000, config.niveles)).toBeNull();
  });
});

describe("fechas", () => {
  const base = new Date("2026-01-31T12:00:00Z");

  it("los puntos quedan pendientes los días configurados", () => {
    expect(fechaDisponible(base, config).toISOString()).toBe("2026-02-14T12:00:00.000Z");
  });

  it("vencen a los meses configurados, o nunca con 0", () => {
    expect(fechaVencimiento(base, config)?.toISOString().slice(0, 7)).toBe("2027-01");
    expect(fechaVencimiento(base, { ...config, mesesVencimiento: 0 })).toBeNull();
  });
});
