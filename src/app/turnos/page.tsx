"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import { currentMonth, formatDate, formatTime } from "@/lib/format";

interface OptionItem {
  id: string;
  nombre: string;
  rol?: string;
}

interface TurnoItem {
  id: string;
  inicio: string;
  fin: string;
  estado: "PROGRAMADO" | "COMPLETADO" | "CANCELADO";
  notas: string | null;
  horas: number;
  nocturno: boolean;
  cliente: { id: string; nombre: string };
  servicio: { id: string; nombre: string; precio: number };
  personal: { id: string; nombre: string; rol: string };
}

export default function TurnosPage() {
  const [mes, setMes] = useState(currentMonth());
  const [filtroPersonal, setFiltroPersonal] = useState("");
  const [turnos, setTurnos] = useState<TurnoItem[]>([]);
  const [clientes, setClientes] = useState<OptionItem[]>([]);
  const [servicios, setServicios] = useState<OptionItem[]>([]);
  const [personal, setPersonal] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [clienteId, setClienteId] = useState("");
  const [servicioId, setServicioId] = useState("");
  const [personalId, setPersonalId] = useState("");
  const [fecha, setFecha] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  });
  const [horaInicio, setHoraInicio] = useState("09:00");
  const [horaFin, setHoraFin] = useState("13:00");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [turnoError, setTurnoError] = useState<string | null>(null);

  const loadTurnos = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (mes) params.set("mes", mes);
      if (filtroPersonal) params.set("personalId", filtroPersonal);
      const res = await fetch(`/api/turnos?${params.toString()}`);
      if (!res.ok) throw new Error("Error al cargar turnos");
      setTurnos((await res.json()) as TurnoItem[]);
    } catch (err) {
      setTurnoError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, [mes, filtroPersonal]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/clientes"),
      fetch("/api/servicios"),
      fetch("/api/personal"),
    ])
      .then(async ([cRes, sRes, pRes]) => {
        if (!active) return;
        if (cRes.ok) {
          const cData = (await cRes.json()) as OptionItem[];
          setClientes(cData);
          if (cData.length > 0) setClienteId((prev) => prev || cData[0].id);
        }
        if (sRes.ok) {
          const sData = (await sRes.json()) as OptionItem[];
          setServicios(sData);
          if (sData.length > 0) setServicioId((prev) => prev || sData[0].id);
        }
        if (pRes.ok) {
          const pData = (await pRes.json()) as OptionItem[];
          setPersonal(pData);
          if (pData.length > 0) setPersonalId((prev) => prev || pData[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (mes) params.set("mes", mes);
    if (filtroPersonal) params.set("personalId", filtroPersonal);
    fetch(`/api/turnos?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Error al cargar turnos");
        return (await res.json()) as TurnoItem[];
      })
      .then((data) => {
        if (active) setTurnos(data);
      })
      .catch((err) => {
        if (active) {
          setTurnoError(
            err instanceof Error ? err.message : "Error desconocido"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mes, filtroPersonal]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setTurnoError(null);
    try {
      const inicio = new Date(`${fecha}T${horaInicio}:00`);
      const fin = new Date(`${fecha}T${horaFin}:00`);
      if (fin.getTime() <= inicio.getTime()) {
        // Permite turnos nocturnos que cruzan medianoche (ej: 22:00 a 06:00).
        fin.setDate(fin.getDate() + 1);
      }

      const res = await fetch("/api/turnos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clienteId,
          servicioId,
          personalId,
          inicio: inicio.toISOString(),
          fin: fin.toISOString(),
          notas,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setTurnoError(json.error ?? "No se pudo agendar el turno");
        return;
      }
      setNotas("");
      await loadTurnos();
    } catch (err) {
      setTurnoError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSaving(false);
    }
  }

  async function handleEstadoChange(
    id: string,
    estado: "PROGRAMADO" | "COMPLETADO" | "CANCELADO"
  ) {
    setTurnoError(null);
    const res = await fetch(`/api/turnos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setTurnoError(json.error ?? "No se pudo cambiar el estado");
      return;
    }
    await loadTurnos();
  }

  async function handleDelete(id: string) {
    setTurnoError(null);
    const res = await fetch(`/api/turnos/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setTurnoError(json.error ?? "No se pudo eliminar el turno");
      return;
    }
    await loadTurnos();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="ops-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[var(--text)] leading-tight">
            Agenda de Turnos
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1.5">
            Asignación de turnos con detección automática de choques de horario.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
          <input
            type="month"
            aria-label="Filtrar por mes"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            className="ops-input ops-mono w-auto min-w-[168px]"
          />
          <select
            aria-label="Filtrar por personal"
            value={filtroPersonal}
            onChange={(e) => setFiltroPersonal(e.target.value)}
            className="ops-select w-auto min-w-[180px]"
          >
            <option value="">Todo el personal</option>
            {personal.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {turnoError && (
        <div
          role="alert"
          data-testid="turno-error"
          className="ops-alert ops-alert-danger font-medium"
        >
          {turnoError}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        data-testid="form-turno"
        className="space-y-4 ops-band"
      >
        <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
          Nuevo turno
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="ops-label" htmlFor="trn-cliente">
              Cliente
            </label>
            <select
              id="trn-cliente"
              required
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="ops-select"
            >
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ops-label" htmlFor="trn-servicio">
              Servicio
            </label>
            <select
              id="trn-servicio"
              required
              value={servicioId}
              onChange={(e) => setServicioId(e.target.value)}
              className="ops-select"
            >
              {servicios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ops-label" htmlFor="trn-personal">
              Personal
            </label>
            <select
              id="trn-personal"
              required
              value={personalId}
              onChange={(e) => setPersonalId(e.target.value)}
              className="ops-select"
            >
              {personal.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.rol})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.85fr_0.85fr_1.45fr] gap-4 items-end">
          <div>
            <label className="ops-label" htmlFor="trn-fecha">
              Fecha
            </label>
            <input
              id="trn-fecha"
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="ops-input ops-mono"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="trn-inicio">
              Hora inicio
            </label>
            <input
              id="trn-inicio"
              type="time"
              required
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className="ops-input ops-mono"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="trn-fin">
              Hora fin
            </label>
            <input
              id="trn-fin"
              type="time"
              required
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              className="ops-input ops-mono"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="trn-notas">
              Notas
            </label>
            <input
              id="trn-notas"
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Opcional"
              className="ops-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[var(--muted)]">
            Los turnos contiguos (fin igual a inicio) están permitidos. Si el fin es anterior al inicio, se agenda al día siguiente.
          </span>
          <button type="submit" disabled={saving} className="ops-btn ops-btn-primary">
            {saving ? "Agendando..." : "Agendar Turno"}
          </button>
        </div>
      </form>

      <section className="space-y-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Turnos
          </h2>
          <span className="text-sm text-[var(--muted)] ops-mono">
            {turnos.length}
          </span>
        </div>

        <div className="ops-table-wrap">
          <table data-testid="tabla-turnos" className="ops-table">
            <thead>
              <tr>
                <th>Fecha y franja</th>
                <th>Cliente</th>
                <th>Servicio</th>
                <th>Personal</th>
                <th>Horas</th>
                <th>Estado</th>
                <th className="text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    Cargando turnos...
                  </td>
                </tr>
              ) : turnos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--muted)] py-8">
                    No hay turnos para este período.
                  </td>
                </tr>
              ) : (
                turnos.map((t) => (
                  <tr
                    key={t.id}
                    className={t.estado === "CANCELADO" ? "opacity-60" : undefined}
                  >
                    <td className="whitespace-nowrap">
                      <div className="ops-mono font-medium text-[var(--text)]">
                        {formatDate(t.inicio)}
                      </div>
                      <div className="ops-mono text-xs text-[var(--muted)] mt-0.5 flex flex-wrap items-center gap-2">
                        <span>
                          {formatTime(t.inicio)} a {formatTime(t.fin)}
                        </span>
                        {t.nocturno && (
                          <span className="ops-tag ops-tag-accent">Nocturno</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="font-medium text-[var(--text)]">
                        {t.cliente.nombre}
                      </div>
                      {t.notas && (
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {t.notas}
                        </div>
                      )}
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
                    <td>
                      <select
                        aria-label={`Estado del turno de ${t.personal.nombre}`}
                        value={t.estado}
                        onChange={(e) =>
                          void handleEstadoChange(
                            t.id,
                            e.target.value as
                              | "PROGRAMADO"
                              | "COMPLETADO"
                              | "CANCELADO"
                          )
                        }
                        className={`ops-status-select ${
                          t.estado === "COMPLETADO"
                            ? "ops-status-ok"
                            : t.estado === "CANCELADO"
                              ? "ops-status-muted"
                              : "ops-status-warn"
                        }`}
                      >
                        <option value="PROGRAMADO">PROGRAMADO</option>
                        <option value="COMPLETADO">COMPLETADO</option>
                        <option value="CANCELADO">CANCELADO</option>
                      </select>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(t.id)}
                        className="ops-btn ops-btn-quiet ops-btn-sm ops-btn-danger"
                        title="Eliminar turno"
                      >
                        Eliminar
                      </button>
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
