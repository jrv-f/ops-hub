import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calcularHoras, esTurnoNocturno } from "@/lib/turnos";
import { currentMonth, getMonthBounds } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    const mesParam = req.nextUrl.searchParams.get("mes") ?? currentMonth();
    const bounds = getMonthBounds(mesParam);
    if (!bounds) {
      return NextResponse.json(
        { error: "Formato de mes inválido (usar YYYY-MM)" },
        { status: 400 }
      );
    }

    const now = new Date();

    const [
      clientesActivos,
      personalActivo,
      serviciosCount,
      turnosMesList,
      liquidacionesMes,
      proximosTurnosRaw,
    ] = await Promise.all([
      prisma.cliente.count({ where: { activo: true } }),
      prisma.personal.count({ where: { activo: true } }),
      prisma.servicio.count(),
      prisma.turno.findMany({
        where: {
          inicio: { gte: bounds.start, lt: bounds.end },
          estado: { not: "CANCELADO" },
        },
        include: {
          servicio: { select: { precio: true } },
        },
      }),
      prisma.liquidacion.findMany({
        where: { mes: mesParam },
        select: { neto: true },
      }),
      prisma.turno.findMany({
        where: {
          inicio: { gte: now },
          estado: "PROGRAMADO",
        },
        include: {
          cliente: { select: { id: true, nombre: true } },
          servicio: { select: { id: true, nombre: true, precio: true } },
          personal: { select: { id: true, nombre: true, rol: true } },
        },
        orderBy: { inicio: "asc" },
        take: 8,
      }),
    ]);

    let horasMes = 0;
    let facturacionEstimada = 0;
    for (const t of turnosMesList) {
      horasMes += calcularHoras(t.inicio, t.fin);
      facturacionEstimada += Number(t.servicio.precio);
    }

    horasMes = Math.round((horasMes + Number.EPSILON) * 100) / 100;
    facturacionEstimada =
      Math.round((facturacionEstimada + Number.EPSILON) * 100) / 100;

    const totalLiquidado =
      Math.round(
        (liquidacionesMes.reduce((acc, l) => acc + Number(l.neto), 0) +
          Number.EPSILON) *
          100
      ) / 100;

    const proximosTurnos = proximosTurnosRaw.map((t) => ({
      id: t.id,
      inicio: t.inicio.toISOString(),
      fin: t.fin.toISOString(),
      estado: t.estado,
      horas: calcularHoras(t.inicio, t.fin),
      nocturno: esTurnoNocturno(t.inicio, t.fin),
      cliente: t.cliente,
      servicio: {
        id: t.servicio.id,
        nombre: t.servicio.nombre,
        precio: Number(t.servicio.precio),
      },
      personal: t.personal,
    }));

    return NextResponse.json({
      mes: mesParam,
      clientesActivos,
      personalActivo,
      serviciosCount,
      turnosMes: turnosMesList.length,
      horasMes,
      facturacionEstimada,
      totalLiquidado,
      proximosTurnos,
    });
  } catch (err) {
    console.error("Error GET /api/dashboard:", err);
    return NextResponse.json(
      { error: "Error al cargar el dashboard" },
      { status: 500 }
    );
  }
}
