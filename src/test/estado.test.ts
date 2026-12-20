import { describe, expect, it } from "vitest";
import { calcularEstado, calcularSenales, estimaciones, porcentajeReal, type RegistroBase } from "@/lib/estado";

const comidas = ["desayuno", "comida", "merienda", "cena"];
function carmen(extraCena?: number): RegistroBase[] {
  const out: RegistroBase[] = [];
  const pat = [80, 85, 78, 85];
  for (let d = 1; d <= 8; d++)
    comidas.forEach((c, i) => out.push({ fecha: `2026-01-${String(d).padStart(2, "0")}`, comida: c, porcentaje_final: pat[i]!, compartida: false }));
  [80, 45, 40].forEach((v, i) => out.push({ fecha: "2026-01-09", comida: comidas[i]!, porcentaje_final: v, compartida: false }));
  if (extraCena != null) out.push({ fecha: "2026-01-09", comida: "cena", porcentaje_final: extraCena, compartida: false });
  return out;
}

describe("estado con línea base personal", () => {
  it("Carmen sale en vigilar: base 82 %, últimas 3 55 %", () => {
    const r = calcularEstado(carmen());
    expect(r.estado).toBe("vigilar");
    expect(Math.round(r.lineaBase!)).toBe(82);
    expect(Math.round(r.ultimas3!)).toBe(55);
    expect(Math.round(r.caida! * 100)).toBe(33);
  });
  it("Carmen pasa a alerta con una cena por debajo del 50 %", () => {
    const r = calcularEstado(carmen(30));
    expect(r.estado).toBe("alerta");
    expect(r.motivo).toContain("Línea base personal 82 %");
  });
  it("las comidas compartidas no cuentan", () => {
    const regs = carmen();
    regs.push({ fecha: "2026-01-09", comida: "cena", porcentaje_final: 0, compartida: true });
    expect(calcularEstado(regs).estado).toBe("vigilar");
  });
  it("caída del 20 % es vigilar y del 35 % alerta", () => {
    const mk = (u: number) => {
      const out: RegistroBase[] = [];
      for (let i = 0; i < 31; i++) out.push({ fecha: `2026-02-${String(1 + Math.floor(i / 4)).padStart(2, "0")}`, comida: comidas[i % 4]!, porcentaje_final: i < 28 ? 100 : u, compartida: false });
      return out;
    };
    expect(calcularEstado(mk(80)).estado).toBe("vigilar");
    expect(calcularEstado(mk(81)).estado).toBe("normal");
    expect(calcularEstado(mk(65)).estado).toBe("alerta");
  });
});

describe("estimaciones", () => {
  it("76 plazas", () => {
    const e = estimaciones(76);
    expect(Math.round(e.ingresos)).toBe(67);
    expect(e.costeRacion).toBe(9120);
    expect(e.ingresosParaPagar.toFixed(1)).toBe("1.6");
    expect(e.camasMes.toFixed(2)).toBe("0.36");
  });
  it("porcentaje real", () => expect(porcentajeReal(400, 100)).toBe(75));
});

import { errorIA as _errorIA, porcentajeReal as _porcentajeReal } from "@/lib/estado";
describe("Medición", () => {
  it("servido 400 g y quedan 100 g: real 75 %", () => {
    expect(_porcentajeReal(400, 100)).toBe(75);
  });
  it("IA 65 % con real 75 %: error -10 puntos", () => {
    expect(_errorIA(65, _porcentajeReal(400, 100))).toBe(-10);
  });
});

describe("línea base sin contaminar por la propia caída", () => {
  it("excluye las últimas 48 horas: base de los días normales", () => {
    const regs: RegistroBase[] = [];
    for (let d = 1; d <= 9; d++)
      comidas.forEach((c) => regs.push({ fecha: `2026-03-${String(d).padStart(2, "0")}`, comida: c, porcentaje_final: d <= 7 ? 84 : 30, compartida: false }));
    const r = calcularEstado(regs);
    expect(Math.round(r.lineaBase!)).toBe(84);
    expect(r.estado).toBe("alerta");
  });
});

describe("cena de Carmen en directo", () => {
  it("con 35 % y con 55 % salta la alerta; con 80 % no", () => {
    expect(calcularEstado(carmen(35)).estado).toBe("alerta");
    expect(calcularEstado(carmen(55)).estado).toBe("alerta");
    expect(calcularEstado(carmen(80)).estado).not.toBe("alerta");
  });
});

describe("umbrales clínicos editables", () => {
  it("40 % también salta con los valores por defecto", () => {
    expect(calcularEstado(carmen(40)).estado).toBe("alerta");
  });
  it("subir la caída de alerta al 50 % devuelve a Carmen (55 %) a cambio de patrón", () => {
    const u = { caidaAlerta: 50, caidaVigilar: 20, corte: 50, bajasVigilar: 2 };
    expect(calcularEstado(carmen(55), u).estado).toBe("vigilar");
  });
  it("bajar la caída de vigilar al 40 % deja a Carmen hoy en Normal", () => {
    const u = { caidaAlerta: 60, caidaVigilar: 40, corte: 50, bajasVigilar: 3 };
    expect(calcularEstado(carmen(), u).estado).toBe("normal");
  });
  it("la regla y los números del aviso quedan expuestos", () => {
    const r = calcularEstado(carmen(30));
    expect(r.regla).toContain("Caída de ingesta");
    expect(r.usadas3?.length).toBe(3);
  });
});

describe("señales tempranas", () => {
  const ahora = Date.parse("2026-01-09T22:00:00Z");
  const confusa = [{ fecha:"2026-01-09", comida:"desayuno", lista:["Más confundido"] }];
  const conBebida = (cena?: number) => carmen(cena).map((r) => ({...r, bebida_final:r.fecha === "2026-01-09" ? r.comida === "desayuno" ? 80 : 65 : 85}));
  it("Carmen sigue ámbar con confusión y cena pendiente", () => expect(calcularSenales(conBebida(), undefined, confusa, [], ahora).estado).toBe("vigilar"));
  it("Carmen al 40 % menciona comida, bebida y confusión", () => {
    const r=calcularSenales(conBebida(40), undefined, confusa, [], ahora);
    expect(r.estado).toBe("alerta"); expect(r.motivo).toContain("Come y bebe menos"); expect(r.motivo).toContain("confusión");
  });
  it("Carmen al 55 % mantiene alerta", () => expect(calcularSenales(conBebida(55), undefined, confusa, [], ahora).estado).toBe("alerta"));
  it("Carmen al 80 % no se convierte en alerta por confusión", () => expect(calcularSenales(conBebida(80), undefined, confusa, [], ahora).estado).toBe("vigilar"));
  it("bebida usa base propia y caída del 35 %", () => {
    const regs=carmen(80).map((r,i,a) => ({...r,porcentaje_final:90,bebida_final:i>=a.length-3 ? 50:100}));
    const r=calcularSenales(regs,undefined,[],[],ahora);
    expect(r.bebida?.lineaBase).toBe(100); expect(r.bebida?.estado).toBe("alerta"); expect(r.estado).toBe("alerta");
  });
  it("bebida ausente no equivale a cero", () => expect(calcularSenales(carmen(80),undefined,[],[],ahora).bebida?.lineaBase).toBeNull());
  it("dos señales distintas en 24 h son ámbar", () => {
    const r=calcularSenales([],undefined,[{fecha:"2026-01-09",comida:"desayuno",lista:["Más confundido","Dolor nuevo"]}],[],ahora);
    expect(r.estado).toBe("vigilar");
  });
  it("una señal recién registrada cuenta aunque sea antes de la hora prevista de comida", () => {
    const r=calcularSenales(carmen(),undefined,[{fecha:"2026-01-09",comida:"desayuno",lista:["Más confundido"],created_at:"2026-01-09T06:00:00Z"}],[],Date.parse("2026-01-09T07:00:00Z"));
    expect(r.blandas).toEqual(["Más confundido"]);
  });
  it("una señal repetida y una de más de 24 h no cuentan como dos", () => {
    const r=calcularSenales([],undefined,[...confusa,...confusa,{fecha:"2026-01-08",comida:"desayuno",lista:["Dolor nuevo"]}],[],ahora);
    expect(r.estado).toBe("normal"); expect(r.blandas).toEqual(["Más confundido"]);
  });
  it("pérdida del 5 % en 30 días es ámbar", () => expect(calcularSenales([],undefined,[],[{fecha:"2026-01-01",kg:100},{fecha:"2026-01-31",kg:95}]).estado).toBe("vigilar"));
  it("pérdida menor al 5 % en 30 días no avisa", () => expect(calcularSenales([],undefined,[],[{fecha:"2026-01-01",kg:100},{fecha:"2026-01-31",kg:95.1}]).estado).toBe("normal"));
  it("pérdida del 10 % en 180 días es ámbar", () => expect(calcularSenales([],undefined,[],[{fecha:"2026-01-01",kg:100},{fecha:"2026-06-30",kg:90}]).estado).toBe("vigilar"));
  it("pesos fuera de 180 días no activan la regla", () => expect(calcularSenales([],undefined,[],[{fecha:"2025-01-01",kg:100},{fecha:"2026-06-30",kg:90}]).estado).toBe("normal"));
});
