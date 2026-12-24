"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/clientes", label: "Clientes" },
  { href: "/servicios", label: "Servicios y Personal" },
  { href: "/turnos", label: "Agenda de Turnos" },
  { href: "/liquidaciones", label: "Liquidaciones" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a href="#main-content" className="skip-link">
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[60px] flex items-center justify-between gap-6">
          <Link
            href="/"
            className="ops-display text-xl font-medium tracking-[-0.015em] text-[var(--text)] hover:text-[var(--accent-text)] whitespace-nowrap"
          >
            OpsHub
          </Link>

          <nav
            className="hidden md:flex items-center gap-6"
            aria-label="Navegación principal"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`py-2 text-sm whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? "border-[var(--accent)] text-[var(--text)] font-medium"
                      : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            className="md:hidden ops-btn ops-btn-quiet ops-btn-sm"
          >
            {mobileOpen ? "Cerrar" : "Menú"}
          </button>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-nav"
            aria-label="Navegación móvil"
            className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 flex flex-col"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`min-h-[44px] flex items-center text-sm border-b last:border-b-0 border-[var(--border)] ${
                    active
                      ? "font-medium text-[var(--accent-text)]"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10"
      >
        {children}
      </main>

      <footer className="border-t border-[var(--border)] py-5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span>OpsHub: gestión interna para clientes, turnos y liquidaciones.</span>
          <span className="ops-mono">PostgreSQL, Prisma y Next.js</span>
        </div>
      </footer>
    </div>
  );
}
