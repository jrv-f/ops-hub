"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { currentMonth, formatARS, formatDateTime } from "@/lib/format";

interface DashboardTurno {
  id: string;
  inicio: string;
  fin: string;
  estado: string;
  horas: number;
  nocturno: boolean;
  cliente: { id: string; nombre: string };
  servicio: { id: string; nombre: string; precio: number };
  personal: { id: string; nombre: string; rol: string };
}

interface DashboardData {
  mes: string;
  clientesActivos: number;
  personalActivo: number;
  serviciosCount: number;
  turnosMes: number;
  horasMes: number;
  facturacionEstimada: number;
  totalLiquidado: number;
  proximosTurnos: DashboardTurno[];
}

export default function DashboardPage() {
  const [mes, setMes] = useState(currentMonth());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard?mes=${encodeURIComponent(mes)}`)
      .then(async (res) => {
        const json = (await res.json()) as DashboardData & { error?: string };
        if (!res.ok) {
          throw new Error(json.error ?? "No se pudo cargar el dashboard");
        }
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError(null);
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="ops-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[var(--text)] leading-tight">
            Dashboard Operativo
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1.5">
            Resumen general de clientes, personal, turnos y liquidaciones.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-[var(--muted)] whitespace-nowrap" htmlFor="dash-mes">
            Mes:
          </label>
          <input
            id="dash-mes"
            type="month"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            className="ops-input ops-mono w-auto min-w-[172px]"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="ops-alert ops-alert-danger">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/clientes" className="ops-btn ops-btn-primary">
          Nuevo cliente o importar CSV
        </Link>
        <Link href="/turnos" className="ops-btn ops-btn-quiet">
          Agendar turno
        </Link>
        <Link href="/liquidaciones" className="ops-btn ops-btn-quiet">
          Liquidaciones del mes
        </Link>
      </div>

      <section className="ops-ledger ops-ledger-3" aria-label="Indicadores del mes">
        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Clientes activos</span>
          <span className="ops-ledger-value">
            {loading ? "-" : data?.clientesActivos ?? 0}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Personal activo</span>
          <span className="ops-ledger-value">
            {loading ? "-" : data?.personalActivo ?? 0}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Turnos del mes</span>
          <span className="ops-ledger-value">
            {loading ? "-" : data?.turnosMes ?? 0}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Horas programadas ({mes})</span>
          <span className="ops-ledger-value">
            {loading ? "-" : `${data?.horasMes ?? 0} hs`}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Facturación estimada</span>
          <span className="ops-ledger-value">
            {loading ? "-" : formatARS(data?.facturacionEstimada ?? 0)}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Total liquidado ({mes})</span>
          <span className="ops-ledger-value">
            {loading ? "-" : formatARS(data?.totalLiquidado ?? 0)}
          </span>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Próximos turnos programados
          </h2>
          <Link href="/turnos" className="ops-link text-sm">
            Ver agenda completa
          </Link>
        </div>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Inicio</th>
                <th>Cliente</th>
                <th>Servicio</th>
                <th>Personal</th>
                <th>Duración</th>
                <th className="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-8">
                    Cargando turnos...
                  </td>
                </tr>
              ) : !data || data.proximosTurnos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-8">
                    No hay próximos turnos programados.
                  </td>
                </tr>
              ) : (
                data.proximosTurnos.map((t) => (
                  <tr key={t.id}>
                    <td className="ops-mono whitespace-nowrap">
                      <span className="font-medium text-[var(--text)]">
                        {formatDateTime(t.inicio)}
                      </span>
                      {t.nocturno && (
                        <span className="ml-2 ops-tag ops-tag-accent">
                          Nocturno
                        </span>
                      )}
                    </td>
                    <td className="font-medium text-[var(--text)]">
                      {t.cliente.nombre}
                    </td>
                    <td className="text-[var(--text)]">{t.servicio.nombre}</td>
                    <td>
                      <div className="font-medium text-[var(--text)]">
                        {t.personal.nombre}
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {t.personal.rol}
                      </div>
                    </td>
                    <td className="ops-mono whitespace-nowrap">{t.horas} hs</td>
                    <td className="ops-mono text-right font-medium text-[var(--text)] whitespace-nowrap">
                      {formatARS(t.servicio.precio)}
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
