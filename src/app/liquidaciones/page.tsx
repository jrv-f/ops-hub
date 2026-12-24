"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import { currentMonth, formatARS } from "@/lib/format";

interface ResumenPersonal {
  personalId: string;
  nombre: string;
  rol: string;
  baseRate: number;
  overtimeRate: number;
  turnosCount: number;
  horasRegulares: number;
  horasExtra: number;
  turnosNocturnos: number;
  brutoEstimado: number;
  netoEstimado: number;
  yaLiquidado: boolean;
}

interface LiquidacionItem {
  id: string;
  personalId: string;
  mes: string;
  horasRegulares: number;
  horasExtra: number;
  turnosNocturnos: number;
  bruto: number;
  deducciones: number;
  neto: number;
  creadoEn: string;
  personal: {
    id: string;
    nombre: string;
    rol: string;
    baseRate: number;
    overtimeRate: number;
  };
}

interface LiquidacionesResponse {
  mes: string;
  liquidaciones: LiquidacionItem[];
  resumenPersonal: ResumenPersonal[];
}

export default function LiquidacionesPage() {
  const [mes, setMes] = useState(currentMonth());
  const [data, setData] = useState<LiquidacionesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [personalId, setPersonalId] = useState("");
  const [nightBonus, setNightBonus] = useState("2500");
  const [deductions, setDeductions] = useState("0");
  const [recalcular, setRecalcular] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (selectedMes: string) => {
    try {
      const res = await fetch(
        `/api/liquidaciones?mes=${encodeURIComponent(selectedMes)}`
      );
      const json = (await res.json()) as LiquidacionesResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? "No se pudieron cargar las liquidaciones");
      }
      setData(json);
      if (json.resumenPersonal.length > 0) {
        setPersonalId((prev) => prev || json.resumenPersonal[0].personalId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/liquidaciones?mes=${encodeURIComponent(mes)}`)
      .then(async (res) => {
        const json = (await res.json()) as LiquidacionesResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            json.error ?? "No se pudieron cargar las liquidaciones"
          );
        }
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError(null);
          if (json.resumenPersonal.length > 0) {
            setPersonalId((prev) => prev || json.resumenPersonal[0].personalId);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error desconocido");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mes]);

  async function generarLiquidacion(params: {
    personalId: string;
    deductions: number;
    nightBonus: number;
    recalcular: boolean;
  }) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/liquidaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...params,
          mes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "No se pudo generar la liquidación");
        return;
      }
      await loadData(mes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await generarLiquidacion({
      personalId,
      deductions: Number(deductions),
      nightBonus: Number(nightBonus),
      recalcular,
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="ops-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[var(--text)] leading-tight">
            Liquidaciones
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1.5">
            Cálculo mensual automático de horas regulares, extras, nocturnidad y deducciones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            aria-label="Filtrar por mes"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            className="ops-input ops-mono w-auto min-w-[168px]"
          />
          <a
            href={`/api/liquidaciones/export?mes=${encodeURIComponent(mes)}`}
            className="ops-btn ops-btn-quiet"
          >
            Exportar CSV
          </a>
        </div>
      </div>

      {error && (
        <div role="alert" className="ops-alert ops-alert-danger">
          {error}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
          Resumen en vivo por personal ({mes})
        </h2>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Personal</th>
                <th>Turnos</th>
                <th>Hs regulares</th>
                <th>Hs extra</th>
                <th>Nocturnos</th>
                <th>Bruto est.</th>
                <th className="text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    Calculando resumen...
                  </td>
                </tr>
              ) : !data || data.resumenPersonal.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    No hay personal activo.
                  </td>
                </tr>
              ) : (
                data.resumenPersonal.map((r) => (
                  <tr key={r.personalId}>
                    <td>
                      <div className="font-medium text-[var(--text)]">
                        {r.nombre}
                      </div>
                      <div className="text-xs text-[var(--muted)]">{r.rol}</div>
                    </td>
                    <td className="ops-mono">{r.turnosCount}</td>
                    <td className="ops-mono whitespace-nowrap">
                      {r.horasRegulares} hs
                    </td>
                    <td className="ops-mono whitespace-nowrap">
                      {r.horasExtra} hs
                    </td>
                    <td className="ops-mono">{r.turnosNocturnos}</td>
                    <td className="ops-mono font-medium text-[var(--text)] whitespace-nowrap">
                      {formatARS(r.brutoEstimado)}
                    </td>
                    <td className="text-right">
                      {r.yaLiquidado ? (
                        <span className="ops-tag ops-tag-ok">Liquidado</span>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void generarLiquidacion({
                              personalId: r.personalId,
                              deductions: 0,
                              nightBonus: 2500,
                              recalcular: false,
                            })
                          }
                          className="ops-btn ops-btn-primary ops-btn-sm"
                        >
                          Liquidar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        data-testid="form-liquidacion"
        className="space-y-4 ops-band"
      >
        <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
          Generar o recalcular liquidación
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="ops-label" htmlFor="liq-personal">
              Personal
            </label>
            <select
              id="liq-personal"
              required
              value={personalId}
              onChange={(e) => setPersonalId(e.target.value)}
              className="ops-select"
            >
              {data?.resumenPersonal.map((r) => (
                <option key={r.personalId} value={r.personalId}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ops-label" htmlFor="liq-bono">
              Bono nocturno (ARS / turno)
            </label>
            <input
              id="liq-bono"
              type="number"
              min="0"
              step="0.01"
              value={nightBonus}
              onChange={(e) => setNightBonus(e.target.value)}
              className="ops-input ops-mono"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="liq-ded">
              Deducciones (ARS)
            </label>
            <input
              id="liq-ded"
              type="number"
              min="0"
              step="0.01"
              value={deductions}
              onChange={(e) => setDeductions(e.target.value)}
              className="ops-input ops-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text)] min-h-[40px] cursor-pointer">
            <input
              type="checkbox"
              checked={recalcular}
              onChange={(e) => setRecalcular(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            Recalcular si ya existe
          </label>
        </div>

        <button
          type="submit"
          disabled={saving || !personalId}
          className="ops-btn ops-btn-primary"
        >
          {saving ? "Procesando..." : "Generar Liquidación"}
        </button>
      </form>

      <section className="space-y-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Liquidaciones guardadas
          </h2>
          <span className="text-sm text-[var(--muted)] ops-mono">
            {data?.liquidaciones.length ?? 0}
          </span>
        </div>

        <div className="ops-table-wrap">
          <table data-testid="tabla-liquidaciones" className="ops-table">
            <thead>
              <tr>
                <th>Personal</th>
                <th>Mes</th>
                <th>Hs reg. / extra</th>
                <th>Nocturnos</th>
                <th>Bruto</th>
                <th>Deducciones</th>
                <th className="text-right">Neto</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    Cargando...
                  </td>
                </tr>
              ) : !data || data.liquidaciones.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    No hay liquidaciones guardadas para {mes}.
                  </td>
                </tr>
              ) : (
                data.liquidaciones.map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium text-[var(--text)]">
                      {l.personal.nombre}
                    </td>
                    <td className="ops-mono text-[var(--muted)]">{l.mes}</td>
                    <td className="ops-mono whitespace-nowrap">
                      {l.horasRegulares} / {l.horasExtra} hs
                    </td>
                    <td className="ops-mono">{l.turnosNocturnos}</td>
                    <td className="ops-mono whitespace-nowrap">
                      {formatARS(l.bruto)}
                    </td>
                    <td className="ops-mono text-[var(--danger)] whitespace-nowrap">
                      {l.deducciones > 0 ? "-" : ""}
                      {formatARS(l.deducciones)}
                    </td>
                    <td className="ops-mono text-right font-semibold text-[var(--text)] whitespace-nowrap">
                      {formatARS(l.neto)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
