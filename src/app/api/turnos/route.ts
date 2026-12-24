import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calcularHoras,
  esTurnoFechaValido,
  esTurnoNocturno,
  hayChoqueFechas,
} from "@/lib/turnos";
import { getMonthBounds } from "@/lib/format";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  try {
    const mes = req.nextUrl.searchParams.get("mes");
    const personalId = req.nextUrl.searchParams.get("personalId");

    const where: {
      inicio?: { gte: Date; lt: Date };
      personalId?: string;
    } = {};

    if (mes) {
      const bounds = getMonthBounds(mes);
      if (!bounds) {
        return NextResponse.json(
          { error: "Formato de mes inválido (usar YYYY-MM)" },
          { status: 400 }
        );
      }
      where.inicio = { gte: bounds.start, lt: bounds.end };
    }

    if (personalId) {
      where.personalId = personalId;
    }

    const turnos = await prisma.turno.findMany({
      where,
      include: {
        cliente: { select: { id: true, nombre: true } },
        servicio: { select: { id: true, nombre: true, precio: true } },
        personal: { select: { id: true, nombre: true, rol: true } },
      },
      orderBy: { inicio: "asc" },
    });

    return NextResponse.json(
      turnos.map((t) => ({
        id: t.id,
        clienteId: t.clienteId,
        servicioId: t.servicioId,
        personalId: t.personalId,
        inicio: t.inicio.toISOString(),
        fin: t.fin.toISOString(),
        estado: t.estado,
        notas: t.notas,
        horas: calcularHoras(t.inicio, t.fin),
        nocturno: esTurnoNocturno(t.inicio, t.fin),
        cliente: t.cliente,
        servicio: {
          id: t.servicio.id,
          nombre: t.servicio.nombre,
          precio: Number(t.servicio.precio),
        },
        personal: t.personal,
      }))
    );
  } catch (err) {
    console.error("Error GET /api/turnos:", err);
    return NextResponse.json(
      { error: "Error al listar turnos" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const clienteId =
      typeof body.clienteId === "string" ? body.clienteId.trim() : "";
    const servicioId =
      typeof body.servicioId === "string" ? body.servicioId.trim() : "";
    const personalId =
      typeof body.personalId === "string" ? body.personalId.trim() : "";
    const inicioRaw = typeof body.inicio === "string" ? body.inicio : "";
    const finRaw = typeof body.fin === "string" ? body.fin : "";
    const notas =
      typeof body.notas === "string" && body.notas.trim().length > 0
        ? body.notas.trim()
        : null;

    if (!clienteId || !servicioId || !personalId) {
      return NextResponse.json(
        { error: "Cliente, servicio y personal son obligatorios" },
        { status: 400 }
      );
    }

    const inicio = new Date(inicioRaw);
    const fin = new Date(finRaw);

    if (!esTurnoFechaValido({ id: "nuevo", inicio, fin })) {
      return NextResponse.json(
        {
          error:
            "Las fechas/horas del turno son inválidas (el fin debe ser posterior al inicio)",
        },
        { status: 400 }
      );
    }

    const windowStart = new Date(inicio.getTime() - TWO_DAYS_MS);
    const windowEnd = new Date(fin.getTime() + TWO_DAYS_MS);

    const existentes = await prisma.turno.findMany({
      where: {
        personalId,
        estado: { not: "CANCELADO" },
        inicio: { lt: windowEnd },
        fin: { gt: windowStart },
      },
      select: { id: true, inicio: true, fin: true },
    });

    const nuevo = { id: "nuevo", inicio, fin };
    for (const ex of existentes) {
      if (hayChoqueFechas(nuevo, ex)) {
        return NextResponse.json(
          {
            error:
              "Choque de horario: el personal ya tiene un turno asignado en esa franja",
            conflictoId: ex.id,
          },
          { status: 409 }
        );
      }
    }

    const turno = await prisma.turno.create({
      data: {
        clienteId,
        servicioId,
        personalId,
        inicio,
        fin,
        estado: "PROGRAMADO",
        notas,
      },
      include: {
        cliente: { select: { id: true, nombre: true } },
        servicio: { select: { id: true, nombre: true, precio: true } },
        personal: { select: { id: true, nombre: true, rol: true } },
      },
    });

    return NextResponse.json(
      {
        id: turno.id,
        clienteId: turno.clienteId,
        servicioId: turno.servicioId,
        personalId: turno.personalId,
        inicio: turno.inicio.toISOString(),
        fin: turno.fin.toISOString(),
        estado: turno.estado,
        notas: turno.notas,
        horas: calcularHoras(turno.inicio, turno.fin),
        nocturno: esTurnoNocturno(turno.inicio, turno.fin),
        cliente: turno.cliente,
        servicio: {
          id: turno.servicio.id,
          nombre: turno.servicio.nombre,
          precio: Number(turno.servicio.precio),
        },
        personal: turno.personal,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error POST /api/turnos:", err);
    return NextResponse.json(
      { error: "Error al crear el turno" },
      { status: 500 }
    );
  }
}
