import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exportarCsv } from "@/lib/csv";
import { currentMonth, getMonthBounds } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    const mes = req.nextUrl.searchParams.get("mes") ?? currentMonth();
    const bounds = getMonthBounds(mes);
    if (!bounds) {
      return NextResponse.json(
        { error: "Formato de mes inválido (usar YYYY-MM)" },
        { status: 400 }
      );
    }

    const liquidaciones = await prisma.liquidacion.findMany({
      where: { mes },
      include: {
        personal: { select: { nombre: true, rol: true } },
      },
      orderBy: { personal: { nombre: "asc" } },
    });

    const csv = exportarCsv(
      [
        "mes",
        "personal",
        "rol",
        "horasRegulares",
        "horasExtra",
        "turnosNocturnos",
        "bruto",
        "deducciones",
        "neto",
      ],
      liquidaciones.map((l) => [
        l.mes,
        l.personal.nombre,
        l.personal.rol,
        Number(l.horasRegulares),
        Number(l.horasExtra),
        l.turnosNocturnos,
        Number(l.bruto),
        Number(l.deducciones),
        Number(l.neto),
      ])
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="liquidaciones-${mes}.csv"`,
      },
    });
  } catch (err) {
    console.error("Error GET /api/liquidaciones/export:", err);
    return NextResponse.json(
      { error: "Error al exportar liquidaciones" },
      { status: 500 }
    );
  }
}
