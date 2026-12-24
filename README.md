# ops-hub

[![CI](https://github.com/jrv-f/ops-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/jrv-f/ops-hub/actions/workflows/ci.yml)

Sistema de gestión interna para reemplazar planillas de Excel: clientes, servicios, personal, agenda de turnos y liquidación mensual.

## Problema

Muchas pymes administran clientes, agenda y sueldos en planillas de Excel frágiles: sin validación, sin histórico, con errores de horario y liquidaciones hechas a mano. `ops-hub` centraliza toda la operación en una aplicación full-stack con base de datos relacional, validación estricta en API y tests automatizados.

## Capturas

### Dashboard Operativo
![Dashboard Operativo](https://raw.githubusercontent.com/jrv-f/ops-hub/main/docs/screenshots/dashboard.png?v=3)

### Agenda de Turnos
![Agenda de Turnos](https://raw.githubusercontent.com/jrv-f/ops-hub/main/docs/screenshots/turnos.png?v=3)

## Funcionalidades

- **Dashboard operativo** (`/`): KPIs en tiempo real por mes (clientes activos, personal activo, turnos, horas programadas, facturación estimada y total liquidado) y tabla de próximos turnos.
- **Clientes** (`/clientes`): alta/baja lógica/eliminación, búsqueda, **importación masiva CSV con validación por fila** (errores detallados y detección de duplicados) y exportación CSV.
- **Servicios y Personal** (`/servicios`): gestión del catálogo de servicios con precio y del equipo con tarifas horarias base y extra.
- **Agenda de Turnos** (`/turnos`): asignación de turnos con **detección automática de choques de horario** (HTTP `409 Conflict`, permitiendo turnos contiguos), soporte para turnos nocturnos, cambio de estado y filtros por mes/personal.
- **Liquidaciones** (`/liquidaciones`): cálculo mensual automático desde turnos (horas regulares, horas extra, bono nocturno y deducciones), protección contra duplicados, opción de recálculo y exportación CSV.

## API Endpoints

| Módulo | Endpoints |
| --- | --- |
| Dashboard | `GET /api/dashboard?mes=YYYY-MM` |
| Clientes | `GET /api/clientes`, `POST /api/clientes`, `PATCH /api/clientes/:id`, `DELETE /api/clientes/:id`, `POST /api/clientes/import`, `GET /api/clientes/export` |
| Servicios | `GET /api/servicios`, `POST /api/servicios`, `PATCH /api/servicios/:id`, `DELETE /api/servicios/:id` |
| Personal | `GET /api/personal`, `POST /api/personal`, `PATCH /api/personal/:id`, `DELETE /api/personal/:id` |
| Turnos | `GET /api/turnos?mes=YYYY-MM&personalId=...`, `POST /api/turnos`, `PATCH /api/turnos/:id`, `DELETE /api/turnos/:id` |
| Liquidaciones | `GET /api/liquidaciones?mes=YYYY-MM`, `POST /api/liquidaciones`, `GET /api/liquidaciones/export?mes=YYYY-MM` |

## Stack y Arquitectura

- **Frontend**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4 + Lucide Icons.
- **Backend / DB**: PostgreSQL + Prisma 6 (migraciones, claves foráneas, constraints únicos).
- **Lógica de negocio pura** (`src/lib/`): `liquidacion.ts`, `turnos.ts`, `csv.ts`, `format.ts`: funciones puras testeables sin DB.
- **Tests**: Vitest (unitarios deterministas) + Playwright (E2E contra app real y PostgreSQL).
- **Deploy / CI**: Docker Compose (app + Postgres con migraciones automáticas) y GitHub Actions con servicio PostgreSQL.

```text
src/
  lib/
    liquidacion.ts   # cálculo de horas regulares/extras, nocturnidad y deducciones
    turnos.ts        # detección de choques de agenda y turnos contiguos
    csv.ts           # parser y validación por fila para importación/exportación CSV
    format.ts        # utilidades de fecha y moneda ARS
  app/
    api/             # Route Handlers REST (Next.js App Router)
    clientes/        # UI clientes + import/export CSV
    servicios/       # UI servicios y personal
    turnos/          # UI agenda de turnos
    liquidaciones/   # UI liquidaciones mensuales
prisma/
  schema.prisma      # modelo relacional
  seed.ts            # datos de ejemplo idempotentes
e2e/
  flujo-completo.spec.ts
docs/
  SPEC.md            # especificación funcional
  screenshots/       # capturas de la aplicación
```

## Cómo correrlo

### Con Docker Compose (app + PostgreSQL)

```bash
docker compose up --build
```

El contenedor `app` ejecuta automáticamente `npx prisma migrate deploy` antes de levantar el servidor en `http://localhost:3000`.

### Local

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

## Tests y Verificación

```bash
npx prisma validate   # valida el schema Prisma
npm run lint          # ESLint (0 errores, 0 warnings)
npm run typecheck     # TypeScript strict (tsc --noEmit)
npm run test          # Vitest (unitarios, deterministas)
npm run build         # build de producción Next.js
npm run test:e2e      # Playwright E2E (requiere DB migrada y seeded)
```

## Flujo de ingeniería asistido por IA

El desarrollo del proyecto se apoyó en especificación previa ([docs/SPEC.md](docs/SPEC.md)) y reglas de repositorio (`CLAUDE.md`) para mantener lógica de negocio pura, tipado estricto, pruebas deterministas y validación continua en CI.
