import { describe, it, expect } from "vitest";
import {
  hayChoque,
  detectarChoques,
  esTurnoValido,
  esTurnoFechaValido,
  hayChoqueFechas,
  detectarChoquesFechas,
  calcularHoras,
  esTurnoNocturno,
} from "../turnos";

describe("hayChoque", () => {
  it("detecta solapamiento", () => {
    const a = { id: "a", start: 9 * 60, end: 17 * 60 };
    const b = { id: "b", start: 16 * 60, end: 24 * 60 };
    expect(hayChoque(a, b)).toBe(true);
  });

  it("turnos contiguos no chocan", () => {
    const a = { id: "a", start: 9 * 60, end: 17 * 60 };
    const b = { id: "b", start: 17 * 60, end: 24 * 60 };
    expect(hayChoque(a, b)).toBe(false);
  });

  it("turnos disjuntos no chocan", () => {
    const a = { id: "a", start: 0, end: 60 };
    const b = { id: "b", start: 120, end: 180 };
    expect(hayChoque(a, b)).toBe(false);
  });

  it("un turno inválido (fin <= inicio) nunca choca", () => {
    const a = { id: "a", start: 100, end: 50 };
    const b = { id: "b", start: 40, end: 200 };
    expect(esTurnoValido(a)).toBe(false);
    expect(hayChoque(a, b)).toBe(false);
  });
});

describe("detectarChoques", () => {
  it("devuelve las parejas que se solapan", () => {
    const turnos = [
      { id: "t1", start: 0, end: 60 },
      { id: "t2", start: 30, end: 90 },
      { id: "t3", start: 200, end: 260 },
    ];
    expect(detectarChoques(turnos)).toEqual([["t1", "t2"]]);
  });

  it("sin solapamientos devuelve lista vacía", () => {
    const turnos = [
      { id: "t1", start: 0, end: 60 },
      { id: "t2", start: 60, end: 120 },
    ];
    expect(detectarChoques(turnos)).toEqual([]);
  });

  it("descarta turnos inválidos", () => {
    const turnos = [
      { id: "bad", start: 10, end: 5 },
      { id: "t1", start: 0, end: 60 },
    ];
    expect(detectarChoques(turnos)).toEqual([]);
  });
});

describe("DateTime helpers", () => {
  const dt = (h: number, m = 0, d = 10) => new Date(2026, 11, d, h, m, 0, 0);

  it("esTurnoFechaValido valida fechas correctas y orden", () => {
    expect(esTurnoFechaValido({ id: "ok", inicio: dt(9), fin: dt(17) })).toBe(true);
    expect(esTurnoFechaValido({ id: "eq", inicio: dt(9), fin: dt(9) })).toBe(false);
    expect(esTurnoFechaValido({ id: "inv", inicio: dt(17), fin: dt(9) })).toBe(false);
    expect(
      esTurnoFechaValido({
        id: "nan",
        inicio: new Date("invalid"),
        fin: dt(17),
      })
    ).toBe(false);
  });

  it("hayChoqueFechas detecta solapamiento y permite contiguos", () => {
    const a = { id: "a", inicio: dt(9), fin: dt(13) };
    const b = { id: "b", inicio: dt(13), fin: dt(17) };
    const c = { id: "c", inicio: dt(12), fin: dt(16) };
    expect(hayChoqueFechas(a, b)).toBe(false);
    expect(hayChoqueFechas(a, c)).toBe(true);
    expect(hayChoqueFechas(b, c)).toBe(true);
  });

  it("detectarChoquesFechas devuelve todas las parejas que se solapan", () => {
    const turnos = [
      { id: "t1", inicio: dt(8), fin: dt(12) },
      { id: "t2", inicio: dt(11), fin: dt(15) },
      { id: "t3", inicio: dt(15), fin: dt(19) },
      { id: "bad", inicio: dt(18), fin: dt(10) },
    ];
    expect(detectarChoquesFechas(turnos)).toEqual([["t1", "t2"]]);
  });

  it("calcularHoras calcula duración redondeada a 2 decimales", () => {
    expect(calcularHoras(dt(9), dt(17))).toBe(8);
    expect(calcularHoras(dt(9, 0), dt(10, 20))).toBe(1.33);
    expect(calcularHoras(dt(17), dt(9))).toBe(0);
    expect(calcularHoras(new Date("invalid"), dt(9))).toBe(0);
  });

  it("esTurnoNocturno detecta inicio nocturno, madrugada y cruce de medianoche", () => {
    expect(esTurnoNocturno(dt(9), dt(17))).toBe(false);
    expect(esTurnoNocturno(dt(21), dt(23))).toBe(true);
    expect(esTurnoNocturno(dt(2), dt(6))).toBe(true);
    expect(esTurnoNocturno(dt(20, 0, 10), dt(2, 0, 11))).toBe(true);
    expect(esTurnoNocturno(dt(17), dt(9))).toBe(false);
  });
});
