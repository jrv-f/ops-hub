"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import { formatARS } from "@/lib/format";

interface Servicio {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  _count: { turnos: number };
}

interface Personal {
  id: string;
  nombre: string;
  rol: string;
  baseRate: number;
  overtimeRate: number;
  activo: boolean;
  _count: { turnos: number; liquidaciones: number };
}

export default function ServiciosPersonalPage() {
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [personal, setPersonal] = useState<Personal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [servNombre, setServNombre] = useState("");
  const [servDesc, setServDesc] = useState("");
  const [servPrecio, setServPrecio] = useState("");

  const [perNombre, setPerNombre] = useState("");
  const [perRol, setPerRol] = useState("");
  const [perBase, setPerBase] = useState("");
  const [perExtra, setPerExtra] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [sRes, pRes] = await Promise.all([
        fetch("/api/servicios"),
        fetch("/api/personal"),
      ]);
      if (!sRes.ok || !pRes.ok) {
        throw new Error("Error al cargar servicios y personal");
      }
      setServicios((await sRes.json()) as Servicio[]);
      setPersonal((await pRes.json()) as Personal[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/servicios"), fetch("/api/personal")])
      .then(async ([sRes, pRes]) => {
        if (!sRes.ok || !pRes.ok) {
          throw new Error("Error al cargar servicios y personal");
        }
        return [
          (await sRes.json()) as Servicio[],
          (await pRes.json()) as Personal[],
        ] as const;
      })
      .then(([sData, pData]) => {
        if (active) {
          setServicios(sData);
          setPersonal(pData);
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
  }, []);

  async function handleCreateServicio(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/servicios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: servNombre,
        descripcion: servDesc,
        precio: Number(servPrecio),
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "No se pudo crear el servicio");
      return;
    }
    setServNombre("");
    setServDesc("");
    setServPrecio("");
    await loadAll();
  }

  async function handleDeleteServicio(id: string) {
    setError(null);
    const res = await fetch(`/api/servicios/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "No se pudo eliminar el servicio");
      return;
    }
    await loadAll();
  }

  async function handleCreatePersonal(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/personal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: perNombre,
        rol: perRol,
        baseRate: Number(perBase),
        overtimeRate: Number(perExtra),
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "No se pudo crear el personal");
      return;
    }
    setPerNombre("");
    setPerRol("");
    setPerBase("");
    setPerExtra("");
    await loadAll();
  }

  async function handleDeletePersonal(id: string) {
    setError(null);
    const res = await fetch(`/api/personal/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "No se pudo eliminar el personal");
      return;
    }
    await loadAll();
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="ops-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[var(--text)] leading-tight">
          Servicios y Personal
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1.5">
          Catálogo de servicios y tarifas horarias del equipo.
        </p>
      </div>

      {error && (
        <div role="alert" className="ops-alert ops-alert-danger">
          {error}
        </div>
      )}

      <section className="space-y-5 ops-band">
        <div className="flex items-baseline gap-2.5">
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Servicios
          </h2>
          <span className="text-sm text-[var(--muted)] ops-mono">
            {servicios.length}
          </span>
        </div>

        <form
          onSubmit={handleCreateServicio}
          className="grid grid-cols-1 md:grid-cols-[1.2fr_1.5fr_0.8fr_auto] gap-3 items-end"
        >
          <div>
            <label className="ops-label" htmlFor="srv-nombre">
              Nombre
            </label>
            <input
              id="srv-nombre"
              type="text"
              required
              value={servNombre}
              onChange={(e) => setServNombre(e.target.value)}
              placeholder="Ej: Guardia Nocturna"
              className="ops-input"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="srv-desc">
              Descripción
            </label>
            <input
              id="srv-desc"
              type="text"
              value={servDesc}
              onChange={(e) => setServDesc(e.target.value)}
              placeholder="Opcional"
              className="ops-input"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="srv-precio">
              Precio (ARS)
            </label>
            <input
              id="srv-precio"
              type="number"
              required
              min="1"
              step="0.01"
              value={servPrecio}
              onChange={(e) => setServPrecio(e.target.value)}
              placeholder="45000"
              className="ops-input ops-mono"
            />
          </div>
          <button type="submit" className="ops-btn ops-btn-primary">
            Agregar Servicio
          </button>
        </form>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Descripción</th>
                <th>Precio</th>
                <th>Turnos</th>
                <th className="text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center text-[var(--muted)] py-6">
                    Cargando...
                  </td>
                </tr>
              ) : servicios.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-[var(--muted)] py-6">
                    No hay servicios cargados.
                  </td>
                </tr>
              ) : (
                servicios.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium text-[var(--text)]">{s.nombre}</td>
                    <td className="text-[var(--muted)]">{s.descripcion || "-"}</td>
                    <td className="ops-mono font-medium text-[var(--text)] whitespace-nowrap">
                      {formatARS(s.precio)}
                    </td>
                    <td className="ops-mono text-[var(--muted)]">
                      {s._count.turnos}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteServicio(s.id)}
                        className="ops-btn ops-btn-quiet ops-btn-sm ops-btn-danger"
                        title="Eliminar servicio"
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

      <section className="space-y-5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Personal
          </h2>
          <span className="text-sm text-[var(--muted)] ops-mono">
            {personal.length}
          </span>
        </div>

        <form
          onSubmit={handleCreatePersonal}
          className="grid grid-cols-1 md:grid-cols-[1.1fr_1.1fr_0.75fr_0.75fr_auto] gap-3 items-end"
        >
          <div>
            <label className="ops-label" htmlFor="per-nombre">
              Nombre
            </label>
            <input
              id="per-nombre"
              type="text"
              required
              value={perNombre}
              onChange={(e) => setPerNombre(e.target.value)}
              placeholder="Ej: Ana Gómez"
              className="ops-input"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="per-rol">
              Rol
            </label>
            <input
              id="per-rol"
              type="text"
              required
              value={perRol}
              onChange={(e) => setPerRol(e.target.value)}
              placeholder="Ej: Técnico Senior"
              className="ops-input"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="per-base">
              Tarifa base / h
            </label>
            <input
              id="per-base"
              type="number"
              required
              min="1"
              step="0.01"
              value={perBase}
              onChange={(e) => setPerBase(e.target.value)}
              placeholder="4500"
              className="ops-input ops-mono"
            />
          </div>
          <div>
            <label className="ops-label" htmlFor="per-extra">
              Tarifa extra / h
            </label>
            <input
              id="per-extra"
              type="number"
              required
              min="0"
              step="0.01"
              value={perExtra}
              onChange={(e) => setPerExtra(e.target.value)}
              placeholder="6750"
              className="ops-input ops-mono"
            />
          </div>
          <button type="submit" className="ops-btn ops-btn-primary">
            Agregar Personal
          </button>
        </form>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Tarifa base</th>
                <th>Tarifa extra</th>
                <th>Turnos</th>
                <th className="text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-6">
                    Cargando...
                  </td>
                </tr>
              ) : personal.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-6">
                    No hay personal cargado.
                  </td>
                </tr>
              ) : (
                personal.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium text-[var(--text)]">{p.nombre}</td>
                    <td className="text-[var(--muted)]">{p.rol}</td>
                    <td className="ops-mono font-medium text-[var(--text)] whitespace-nowrap">
                      {formatARS(p.baseRate)}/h
                    </td>
                    <td className="ops-mono text-[var(--muted)] whitespace-nowrap">
                      {formatARS(p.overtimeRate)}/h
                    </td>
                    <td className="ops-mono text-[var(--muted)]">
                      {p._count.turnos}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeletePersonal(p.id)}
                        className="ops-btn ops-btn-quiet ops-btn-sm ops-btn-danger"
                        title="Eliminar personal"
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
