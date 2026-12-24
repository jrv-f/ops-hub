/**
 * Importación, validación y exportación de planillas CSV (RFC-4180).
 * Funciones puras: sin I/O, sin DB.
 */

export interface ClienteFila {
  nombre: string;
  email: string;
  telefono: string;
}

export interface ErrorFila {
  /** Número de fila 1-based (la fila 1 es el encabezado). */
  fila: number;
  mensaje: string;
}

export interface ResultadoImportacion {
  validas: ClienteFila[];
  errores: ErrorFila[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEL_RE = /^[0-9+\-\s()]{6,20}$/;

/** Parsea una línea CSV respetando comillas RFC-4180 y comillas escapadas (""). */
function parsearLineaCsv(linea: string): string[] {
  const campos: string[] = [];
  let actual = "";
  let enComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const char = linea[i];
    if (enComillas) {
      if (char === '"') {
        if (linea[i + 1] === '"') {
          actual += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        actual += char;
      }
    } else if (char === '"') {
      enComillas = true;
    } else if (char === ",") {
      campos.push(actual.trim());
      actual = "";
    } else {
      actual += char;
    }
  }
  campos.push(actual.trim());
  return campos;
}

export function importarClientes(csv: string): ResultadoImportacion {
  const rawLines = csv.split(/\r?\n/);

  const validas: ClienteFila[] = [];
  const errores: ErrorFila[] = [];
  const emailsVistos = new Set<string>();

  // La fila 1 se asume encabezado; se preservan los números de línea originales.
  for (let i = 1; i < rawLines.length; i++) {
    const linea = rawLines[i].trim();
    if (linea.length === 0) continue;

    const filaNumero = i + 1;
    const [nombre = "", email = "", telefono = ""] = parsearLineaCsv(linea);

    const problemas: string[] = [];
    if (!nombre) problemas.push("nombre vacío");
    if (!EMAIL_RE.test(email)) {
      problemas.push("email inválido");
    } else {
      const emailKey = email.toLowerCase();
      if (emailsVistos.has(emailKey)) {
        problemas.push("email duplicado en el archivo");
      } else {
        emailsVistos.add(emailKey);
      }
    }
    if (!TEL_RE.test(telefono)) problemas.push("teléfono inválido");

    if (problemas.length > 0) {
      errores.push({ fila: filaNumero, mensaje: problemas.join("; ") });
    } else {
      validas.push({ nombre, email, telefono });
    }
  }

  return { validas, errores };
}

function escaparCampoCsv(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return "";
  const str = String(valor);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportarCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lineas = [headers.map(escaparCampoCsv).join(",")];
  for (const row of rows) {
    lineas.push(row.map(escaparCampoCsv).join(","));
  }
  return lineas.join("\n");
}
