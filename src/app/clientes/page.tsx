"use client";

import { useEffect, useState, useCallback, FormEvent, ChangeEvent } from "react";

interface Cliente {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  activo: boolean;
  creadoEn: string;
  _count: { turnos: number };
}

interface ErrorFila {
  fila: number;
  mensaje: string;
}

interface ImportResult {
  creados: number;
  duplicadosDb: string[];
  errores: ErrorFila[];
}

const EJEMPLO_CSV = `nombre,email,telefono
"Constructora del Sur",contacto@construsur.com.ar,+54 11 4555-1001
"Clinica Norte",admin@clinicanorte.com.ar,+54 11 4555-2002
"Fila Invalida",no-es-email,123`;

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [saving, setSaving] = useState(false);

  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const loadClientes = useCallback(async () => {
    try {
      const res = await fetch("/api/clientes");
      if (!res.ok) throw new Error("Error al cargar clientes");
      const data = (await res.json()) as Cliente[];
      setClientes(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/clientes")
      .then(async (res) => {
        if (!res.ok) throw new Error("Error al cargar clientes");
        return (await res.json()) as Cliente[];
      })
      .then((data) => {
        if (active) setClientes(data);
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

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, email, telefono }),
      });
      const json = (await res.json()) as Cliente & { error?: string };
      if (!res.ok) {
        setError(json.error ?? "No se pudo crear el cliente");
        return;
      }
      setNombre("");
      setEmail("");
      setTelefono("");
      await loadClientes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActivo(cliente: Cliente) {
    setError(null);
    const res = await fetch(`/api/clientes/${cliente.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activo: !cliente.activo }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "No se pudo actualizar el cliente");
      return;
    }
    await loadClientes();
  }

  async function handleDelete(id: string) {
    setError(null);
    const res = await fetch(`/api/clientes/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "No se pudo eliminar el cliente");
      return;
    }
    await loadClientes();
  }

  async function handleImportCsv(e: FormEvent) {
    e.preventDefault();
    setImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const res = await fetch("/api/clientes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const json = (await res.json()) as ImportResult & { error?: string };
      if (!res.ok) {
        setImportError(json.error ?? "Error al importar CSV");
        return;
      }
      setImportResult(json);
      await loadClientes();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setImporting(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file, "utf-8");
  }

  const filtrados = clientes.filter((c) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    return (
      c.nombre.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.telefono.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="ops-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[var(--text)] leading-tight">
            Clientes
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1.5">
            Gestión de clientes, importación masiva CSV con validación por fila y exportación.
          </p>
        </div>
        <a href="/api/clientes/export" download className="ops-btn ops-btn-quiet">
          Exportar CSV
        </a>
      </div>

      {error && (
        <div role="alert" className="ops-alert ops-alert-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 ops-band">
        <form
          onSubmit={handleCreate}
          data-testid="form-cliente"
          className="space-y-4"
        >
          <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
            Nuevo Cliente
          </h2>

          <div>
            <label className="ops-label" htmlFor="cli-nombre">
              Nombre o razón social
            </label>
            <input
              id="cli-nombre"
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Estudio Jurídico Pérez"
              className="ops-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ops-label" htmlFor="cli-email">
                Email
              </label>
              <input
                id="cli-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contacto@empresa.com.ar"
                className="ops-input ops-mono"
              />
            </div>
            <div>
              <label className="ops-label" htmlFor="cli-tel">
                Teléfono
              </label>
              <input
                id="cli-tel"
                type="text"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+54 11 4555-0000"
                className="ops-input ops-mono"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="ops-btn ops-btn-primary">
            {saving ? "Guardando..." : "Crear Cliente"}
          </button>
        </form>

        <form
          onSubmit={handleImportCsv}
          data-testid="form-import-csv"
          className="space-y-4 lg:border-l lg:border-[var(--border)] lg:pl-12"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
              Importar Clientes (CSV)
            </h2>
            <button
              type="button"
              onClick={() => setCsvText(EJEMPLO_CSV)}
              className="ops-link text-sm bg-transparent border-0 p-0 cursor-pointer"
            >
              Cargar ejemplo
            </button>
          </div>

          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            aria-label="Subir archivo CSV"
            className="ops-file"
          />

          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="nombre,email,telefono"
            aria-label="Contenido CSV"
            className="ops-textarea"
          />

          <button
            type="submit"
            disabled={importing || !csvText.trim()}
            className="ops-btn ops-btn-quiet"
          >
            {importing ? "Importando..." : "Importar CSV"}
          </button>

          {importError && (
            <div role="alert" className="ops-alert ops-alert-danger text-xs">
              {importError}
            </div>
          )}

          {importResult && (
            <div
              data-testid="import-result"
              className="ops-alert text-xs space-y-1.5"
            >
              <div className="font-semibold text-[var(--ok)]">
                Creados correctamente: {importResult.creados}
              </div>
              {importResult.duplicadosDb.length > 0 && (
                <div className="text-[var(--warn)]">
                  Ya existían en DB ({importResult.duplicadosDb.length}):{" "}
                  {importResult.duplicadosDb.join(", ")}
                </div>
              )}
              {importResult.errores.length > 0 && (
                <div className="text-[var(--danger)]">
                  <div className="font-medium">
                    Filas con error ({importResult.errores.length}):
                  </div>
                  <ul className="list-disc list-inside mt-1 space-y-0.5">
                    {importResult.errores.map((err, idx) => (
                      <li key={idx}>
                        Fila {err.fila}: {err.mensaje}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </form>
      </div>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="ops-display text-2xl font-medium tracking-[-0.015em] text-[var(--text)]">
              Listado de clientes
            </h2>
            <span className="text-sm text-[var(--muted)] ops-mono">
              {filtrados.length}
            </span>
          </div>
          <div className="w-full sm:w-72">
            <label className="sr-only" htmlFor="buscar-cliente">
              Buscar clientes
            </label>
            <input
              id="buscar-cliente"
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, email o teléfono"
              className="ops-input"
            />
          </div>
        </div>

        <div className="ops-table-wrap">
          <table data-testid="tabla-clientes" className="ops-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Teléfono</th>
                <th>Turnos</th>
                <th>Estado</th>
                <th className="text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-8">
                    Cargando clientes...
                  </td>
                </tr>
              ) : filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-[var(--muted)] py-8">
                    No se encontraron clientes.
                  </td>
                </tr>
              ) : (
                filtrados.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium text-[var(--text)]">{c.nombre}</td>
                    <td className="ops-mono text-[var(--muted)]">{c.email}</td>
                    <td className="ops-mono whitespace-nowrap text-[var(--muted)]">
                      {c.telefono}
                    </td>
                    <td className="ops-mono">{c._count.turnos}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => void handleToggleActivo(c)}
                        className={`ops-tag cursor-pointer ${
                          c.activo ? "ops-tag-ok" : "ops-tag-muted"
                        }`}
                      >
                        {c.activo ? "Activo" : "Inactivo"}
                      </button>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(c.id)}
                        className="ops-btn ops-btn-quiet ops-btn-sm ops-btn-danger"
                        title="Eliminar cliente"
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
