import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importarClientes } from "@/lib/csv";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const csv = typeof body.csv === "string" ? body.csv : "";
    if (!csv.trim()) {
      return NextResponse.json(
        { error: "El contenido CSV está vacío" },
        { status: 400 }
      );
    }

    const { validas, errores } = importarClientes(csv);

    const existentes = await prisma.cliente.findMany({
      select: { email: true },
    });
    const emailsDb = new Set(existentes.map((c) => c.email.toLowerCase()));

    const aCrear: Array<{ nombre: string; email: string; telefono: string }> =
      [];
    const duplicadosDb: string[] = [];

    for (const fila of validas) {
      const key = fila.email.toLowerCase();
      if (emailsDb.has(key)) {
        duplicadosDb.push(fila.email);
      } else {
        emailsDb.add(key);
        aCrear.push(fila);
      }
    }

    let creados = 0;
    if (aCrear.length > 0) {
      const res = await prisma.cliente.createMany({
        data: aCrear.map((c) => ({
          nombre: c.nombre,
          email: c.email,
          telefono: c.telefono,
          activo: true,
        })),
        skipDuplicates: true,
      });
      creados = res.count;
    }

    return NextResponse.json({
      creados,
      duplicadosDb,
      errores,
    });
  } catch (err) {
    console.error("Error POST /api/clientes/import:", err);
    return NextResponse.json(
      { error: "Error al importar el CSV de clientes" },
      { status: 500 }
    );
  }
}
