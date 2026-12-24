# ops-hub — Especificación funcional

Sistema de gestión interna para reemplazar planillas de Excel.

## Alcance

- **Clientes**: alta, baja lógica (`activo`) y edición. Importación masiva desde CSV (RFC-4180) con validación por fila y detección de duplicados. Exportación CSV.
- **Servicios**: catálogo único de servicios contratados con descripción y precio.
- **Turnos / agenda**: asignación de turnos a clientes, servicios y personal con estado (`PROGRAMADO`, `COMPLETADO`, `CANCELADO`) y notas. Detección de choques de horario.
- **Personal**: equipo con rol, tarifa base (`baseRate`), tarifa extra (`overtimeRate`) y estado activo.
- **Liquidación mensual**: cálculo de sueldos (horas regulares, extra, bonos nocturnos, deducciones) a partir de turnos o carga manual.

## Modelo de datos (`prisma/schema.prisma`)

- `Cliente`: `id`, `nombre`, `email` (`@unique`), `telefono`, `activo`, `creadoEn`, `turnos`.
- `Servicio`: `id`, `nombre` (`@unique`), `descripcion?`, `precio`, `turnos`.
- `Personal`: `id`, `nombre`, `rol`, `baseRate`, `overtimeRate`, `activo`, `turnos`, `liquidaciones`.
- `EstadoTurno`: `PROGRAMADO | COMPLETADO | CANCELADO`.
- `Turno`: `id`, `clienteId`, `servicioId`, `personalId`, `inicio`, `fin`, `estado`, `notas?`, `creadoEn`. Índices en `[clienteId]`, `[personalId, inicio]`, `[servicioId]`.
- `Liquidacion`: `id`, `personalId`, `mes` (`YYYY-MM`), `horasRegulares`, `horasExtra`, `turnosNocturnos`, `bruto`, `deducciones`, `neto`, `creadoEn`. Único por `[personalId, mes]`.

## Reglas de negocio y dominio (`src/lib/*`)

1. **Turnos (`src/lib/turnos.ts`)**:
   - Un turno no puede solaparse con otro turno del mismo personal (`detectarChoques`, `detectarChoquesFechas`).
   - Turnos contiguos (`fin == inicio` de otro) son permitidos.
   - `calcularHoras(inicio, fin)` redondea a 2 decimales y devuelve `0` ante rangos inválidos.
   - `esTurnoNocturno(inicio, fin)` es verdadero si inicia a las `>= 21:00` o `< 06:00`, o cruza la medianoche (hora local).
2. **Liquidación (`src/lib/liquidacion.ts`)**:
   - Tarifas, horas, turnos nocturnos, bonos y deducciones se acotan a `>= 0`.
   - La liquidación nunca es negativa: si las deducciones superan el bruto, el neto es `0`.
   - `liquidarTurnos` calcula horas regulares/extra (base 160 h/mes por defecto) y turnos nocturnos (bono \$2.500 por defecto).
   - Una liquidación por personal y mes es única (`@@unique([personalId, mes])`).
3. **CSV (`src/lib/csv.ts`)**:
   - `importarClientes` parsea campos RFC-4180 (comillas y `""`), preserva números de fila reales al ignorar líneas en blanco y detecta emails duplicados dentro del mismo archivo (case-insensitive).
   - `exportarCsv` escapa comas, comillas y saltos de línea.

## Flujo principal (E2E)

crear cliente → importar planilla → asignar turno → liquidar mes.

## Datos

PostgreSQL vía Prisma (`src/lib/prisma.ts`, seed idempotente en `prisma/seed.ts`).
