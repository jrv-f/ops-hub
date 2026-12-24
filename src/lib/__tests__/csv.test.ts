import { describe, it, expect } from "vitest";
import { importarClientes, exportarCsv } from "../csv";

describe("importarClientes", () => {
  it("importa filas válidas e ignora el encabezado", () => {
    const csv =
      "nombre,email,telefono\nAna,ana@mail.com,1122334455\nLuis,luis@mail.com,1155667788";
    const r = importarClientes(csv);
    expect(r.validas).toHaveLength(2);
    expect(r.errores).toHaveLength(0);
    expect(r.validas[0]).toEqual({
      nombre: "Ana",
      email: "ana@mail.com",
      telefono: "1122334455",
    });
  });

  it("reporta email inválido con número de fila correcto", () => {
    const csv =
      "nombre,email,telefono\nAna,ana@mail.com,1122334455\nBob,not-an-email,1122334455";
    const r = importarClientes(csv);
    expect(r.validas).toHaveLength(1);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0].fila).toBe(3);
    expect(r.errores[0].mensaje).toContain("email inválido");
  });

  it("preserva el número de fila real cuando hay líneas vacías", () => {
    const csv =
      "nombre,email,telefono\n\nAna,ana@mail.com,1122334455\n\nBob,invalido,1122334455";
    const r = importarClientes(csv);
    expect(r.validas).toHaveLength(1);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0].fila).toBe(5);
  });

  it("soporta campos entre comillas RFC-4180", () => {
    const csv =
      'nombre,email,telefono\n"Pérez, Juan",juan@mail.com,1122334455\n"Café ""Centro""",cafe@mail.com,1155667788';
    const r = importarClientes(csv);
    expect(r.errores).toHaveLength(0);
    expect(r.validas).toEqual([
      { nombre: "Pérez, Juan", email: "juan@mail.com", telefono: "1122334455" },
      { nombre: 'Café "Centro"', email: "cafe@mail.com", telefono: "1155667788" },
    ]);
  });

  it("detecta emails duplicados dentro del mismo archivo (case-insensitive)", () => {
    const csv =
      "nombre,email,telefono\nAna,ana@mail.com,1122334455\nAna Dup,ANA@mail.com,1199887766";
    const r = importarClientes(csv);
    expect(r.validas).toHaveLength(1);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0].fila).toBe(3);
    expect(r.errores[0].mensaje).toContain("email duplicado en el archivo");
  });

  it("reporta nombre vacío y teléfono inválido juntos", () => {
    const csv = "nombre,email,telefono\n,ana@mail.com,abc";
    const r = importarClientes(csv);
    expect(r.validas).toHaveLength(0);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0].mensaje).toContain("nombre vacío");
    expect(r.errores[0].mensaje).toContain("teléfono inválido");
  });

  it("CSV con solo encabezado devuelve todo vacío", () => {
    const r = importarClientes("nombre,email,telefono");
    expect(r.validas).toEqual([]);
    expect(r.errores).toEqual([]);
  });
});

describe("exportarCsv", () => {
  it("escapa comas, comillas y saltos de línea correctamente", () => {
    const out = exportarCsv(
      ["Nombre", "Notas", "Precio"],
      [
        ["Estudio, Sur", 'Incluye "IT"', 45000],
        ["Café", null, undefined],
      ]
    );
    expect(out).toBe(
      'Nombre,Notas,Precio\n"Estudio, Sur","Incluye ""IT""",45000\nCafé,,'
    );
  });
});
