/**
 * Cálculo de liquidación mensual de personal.
 * Función pura: sin I/O, sin DB, determinista.
 */

import { calcularHoras, esTurnoNocturno } from "./turnos";

export interface LiquidacionInput {
  baseRate: number;
  overtimeRate: number;
  regularHours: number;
  overtimeHours: number;
  nightShifts?: number;
  /** Bono fijo por cada turno nocturno. */
  nightBonus?: number;
  deductions?: number;
}

export interface LiquidacionResult {
  regularPay: number;
  overtimePay: number;
  nightBonus: number;
  gross: number;
  deductions: number;
  net: number;
}

const clamp = (n: number, min = 0): number => Math.max(min, n);
const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function liquidar(input: LiquidacionInput): LiquidacionResult {
  const baseRate = clamp(input.baseRate);
  const overtimeRate = clamp(input.overtimeRate);
  const regularHours = clamp(input.regularHours);
  const overtimeHours = clamp(input.overtimeHours);
  const nightShifts = clamp(input.nightShifts ?? 0);
  const nightBonusRate = clamp(input.nightBonus ?? 0);

  const regularPay = round2(regularHours * baseRate);
  const overtimePay = round2(overtimeHours * overtimeRate);
  const nightBonus = round2(nightShifts * nightBonusRate);
  const gross = round2(regularPay + overtimePay + nightBonus);
  const deductions = clamp(input.deductions ?? 0);
  const net = round2(Math.max(0, gross - deductions));

  return { regularPay, overtimePay, nightBonus, gross, deductions, net };
}

export interface LiquidarTurnosParams {
  baseRate: number;
  overtimeRate: number;
  turnos: Array<{ inicio: Date; fin: Date }>;
  horasMensualesBase?: number;
  nightBonus?: number;
  deductions?: number;
}

export type LiquidarTurnosResult = LiquidacionResult & {
  regularHours: number;
  overtimeHours: number;
  nightShifts: number;
};

export function liquidarTurnos(
  params: LiquidarTurnosParams
): LiquidarTurnosResult {
  const horasMensualesBase = clamp(params.horasMensualesBase ?? 160);
  const nightBonus = params.nightBonus ?? 2500;
  const deductions = params.deductions ?? 0;

  let totalHoras = 0;
  let nightShifts = 0;

  for (const turno of params.turnos) {
    const h = calcularHoras(turno.inicio, turno.fin);
    if (h > 0) {
      totalHoras += h;
      if (esTurnoNocturno(turno.inicio, turno.fin)) {
        nightShifts += 1;
      }
    }
  }

  totalHoras = round2(totalHoras);
  const regularHours = round2(Math.min(totalHoras, horasMensualesBase));
  const overtimeHours = round2(Math.max(0, totalHoras - horasMensualesBase));

  const resultado = liquidar({
    baseRate: params.baseRate,
    overtimeRate: params.overtimeRate,
    regularHours,
    overtimeHours,
    nightShifts,
    nightBonus,
    deductions,
  });

  return {
    ...resultado,
    regularHours,
    overtimeHours,
    nightShifts,
  };
}
