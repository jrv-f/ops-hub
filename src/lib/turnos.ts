/**
 * Detección de choques entre turnos y utilidades de horario.
 * Soporta tanto turnos expresados en minutos desde la medianoche como DateTime.
 */

export interface Turno {
  id: string;
  /** Minutos desde la medianoche. */
  start: number;
  /** Minutos desde la medianoche. */
  end: number;
}

export interface TurnoFecha {
  id: string;
  inicio: Date;
  fin: Date;
}

export function esTurnoValido(t: Turno): boolean {
  return Number.isFinite(t.start) && Number.isFinite(t.end) && t.end > t.start;
}

/** Dos turnos chocan si se solapan. Turnos contiguos (fin == inicio) NO chocan. */
export function hayChoque(a: Turno, b: Turno): boolean {
  if (!esTurnoValido(a) || !esTurnoValido(b)) return false;
  return a.start < b.end && b.start < a.end;
}

export function detectarChoques(turnos: Turno[]): Array<[string, string]> {
  const validos = turnos.filter(esTurnoValido);
  const choques: Array<[string, string]> = [];
  for (let i = 0; i < validos.length; i++) {
    for (let j = i + 1; j < validos.length; j++) {
      if (hayChoque(validos[i], validos[j])) {
        choques.push([validos[i].id, validos[j].id]);
      }
    }
  }
  return choques;
}

function esFechaValida(d: Date): boolean {
  return d instanceof Date && Number.isFinite(d.getTime());
}

export function esTurnoFechaValido(t: TurnoFecha): boolean {
  return (
    esFechaValida(t.inicio) &&
    esFechaValida(t.fin) &&
    t.fin.getTime() > t.inicio.getTime()
  );
}

/** Dos turnos DateTime chocan si se solapan. Contiguos (fin === inicio) NO chocan. */
export function hayChoqueFechas(a: TurnoFecha, b: TurnoFecha): boolean {
  if (!esTurnoFechaValido(a) || !esTurnoFechaValido(b)) return false;
  return (
    a.inicio.getTime() < b.fin.getTime() &&
    b.inicio.getTime() < a.fin.getTime()
  );
}

export function detectarChoquesFechas(
  turnos: TurnoFecha[]
): Array<[string, string]> {
  const validos = turnos.filter(esTurnoFechaValido);
  const choques: Array<[string, string]> = [];
  for (let i = 0; i < validos.length; i++) {
    for (let j = i + 1; j < validos.length; j++) {
      if (hayChoqueFechas(validos[i], validos[j])) {
        choques.push([validos[i].id, validos[j].id]);
      }
    }
  }
  return choques;
}

/** Calcula la duración en horas redondeada a 2 decimales (0 si es inválido). */
export function calcularHoras(inicio: Date, fin: Date): number {
  if (!esFechaValida(inicio) || !esFechaValida(fin)) return 0;
  const diffMs = fin.getTime() - inicio.getTime();
  if (diffMs <= 0) return 0;
  const horas = diffMs / (1000 * 60 * 60);
  return Math.round((horas + Number.EPSILON) * 100) / 100;
}

/**
 * Determina si un turno es nocturno (usando hora local):
 * comienza a las >= 21:00 o < 06:00, o cruza la medianoche.
 */
export function esTurnoNocturno(inicio: Date, fin: Date): boolean {
  if (!esFechaValida(inicio) || !esFechaValida(fin)) return false;
  if (fin.getTime() <= inicio.getTime()) return false;

  const horaInicio = inicio.getHours();
  if (horaInicio >= 21 || horaInicio < 6) return true;

  const cruzaMedianoche =
    inicio.getFullYear() !== fin.getFullYear() ||
    inicio.getMonth() !== fin.getMonth() ||
    inicio.getDate() !== fin.getDate();

  return cruzaMedianoche;
}
