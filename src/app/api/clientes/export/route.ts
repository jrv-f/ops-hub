import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exportarCsv } from "@/lib/csv";

export async function GET() {
  try {
    const clientes = await prisma.cliente.findMany({
      orderBy: { creadoEn: "desc" },
    });

    const csv = exportarCsv(
      ["nombre", "email", "telefono", "activo", "creadoEn"],
      clientes.map((c) => [
        c.nombre,
        c.email,
        c.telefono,
        c.activo ? "Si" : "No",
        c.creadoEn.toISOString(),
      ])
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="clientes.csv"',
      },
    });
  } catch (err) {
    console.error("Error GET /api/clientes/export:", err);
    return NextResponse.json(
      { error: "Error al exportar clientes" },
      { status: 500 }
    );
  }
}
