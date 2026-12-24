import { describe, it, expect } from "vitest";
import { liquidar, liquidarTurnos } from "../liquidacion";

describe("liquidar", () => {
  it("calcula solo horas regulares", () => {
    const r = liquidar({
      baseRate: 1000,
      overtimeRate: 1500,
      regularHours: 40,
      overtimeHours: 0,
    });
    expect(r.regularPay).toBe(40000);
    expect(r.overtimePay).toBe(0);
    expect(r.net).toBe(40000);
  });

  it("suma horas extra a la tarifa de extra", () => {
    const r = liquidar({
      baseRate: 1000,
      overtimeRate: 1500,
      regularHours: 40,
      overtimeHours: 8,
    });
    expect(r.overtimePay).toBe(12000);
    expect(r.gross).toBe(52000);
  });

  it("aplica bono por turnos nocturnos", () => {
    const r = liquidar({
      baseRate: 1000,
      overtimeRate: 1500,
      regularHours: 40,
      overtimeHours: 0,
      nightShifts: 2,
      nightBonus: 500,
    });
    expect(r.nightBonus).toBe(1000);
    expect(r.gross).toBe(41000);
  });

  it("el neto nunca es negativo cuando las deducciones superan el bruto", () => {
    const r = liquidar({
      baseRate: 100,
      overtimeRate: 100,
      regularHours: 10,
      overtimeHours: 0,
      deductions: 5000,
    });
    expect(r.gross).toBe(1000);
    expect(r.net).toBe(0);
  });

  it("redondea a dos decimales", () => {
    const r = liquidar({
      baseRate: 33.33,
      overtimeRate: 0,
      regularHours: 3,
      overtimeHours: 0,
    });
    expect(r.regularPay).toBe(99.99);
  });

  it("ignora horas y tarifas negativas", () => {
    const r = liquidar({
      baseRate: -1000,
      overtimeRate: -1500,
      regularHours: -5,
      overtimeHours: -2,
    });
    expect(r.regularPay).toBe(0);
    expect(r.overtimePay).toBe(0);
    expect(r.net).toBe(0);
  });
});

describe("liquidarTurnos", () => {
  const dt = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m, 0, 0);

  it("calcula horas regulares, extra y turnos nocturnos", () => {
    const r = liquidarTurnos({
      baseRate: 4000,
      overtimeRate: 6000,
      horasMensualesBase: 16,
      nightBonus: 2500,
      deductions: 10000,
      turnos: [
        { inicio: dt(1, 9), fin: dt(1, 17) }, // 8h diurno
        { inicio: dt(2, 9), fin: dt(2, 17) }, // 8h diurno
        { inicio: dt(3, 22), fin: dt(4, 6) }, // 8h nocturno (extra)
      ],
    });

    expect(r.regularHours).toBe(16);
    expect(r.overtimeHours).toBe(8);
    expect(r.nightShifts).toBe(1);
    expect(r.regularPay).toBe(64000);
    expect(r.overtimePay).toBe(48000);
    expect(r.nightBonus).toBe(2500);
    expect(r.gross).toBe(114500);
    expect(r.net).toBe(104500);
  });

  it("ignora turnos inválidos", () => {
    const r = liquidarTurnos({
      baseRate: 1000,
      overtimeRate: 1500,
      turnos: [{ inicio: dt(5, 17), fin: dt(5, 9) }],
    });
    expect(r.regularHours).toBe(0);
    expect(r.overtimeHours).toBe(0);
    expect(r.nightShifts).toBe(0);
    expect(r.net).toBe(0);
  });
});
