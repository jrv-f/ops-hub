import { NextRequest, NextResponse } from "next/server";
import { EstadoTurno } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calcularHoras, esTurnoNocturno, hayChoqueFechas } from "@/lib/turnos";
import { isPrismaCode } from "@/lib/format";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const ESTADOS_VALIDOS: EstadoTurno[] = [
  "PROGRAMADO",
  "COMPLETADO",
  "CANCELADO",
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;

    const actual = await prisma.turno.findUnique({ where: { id } });
    if (!actual) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }

    const data: { estado?: EstadoTurno; notas?: string | null } = {};

    if (body.estado !== undefined) {
      const estado = body.estado as EstadoTurno;
      if (!ESTADOS_VALIDOS.includes(estado)) {
        return NextResponse.json(
          { error: "Estado de turno inválido" },
          { status: 400 }
        );
      }

      if (actual.estado === "CANCELADO" && estado !== "CANCELADO") {
        const windowStart = new Date(actual.inicio.getTime() - TWO_DAYS_MS);
        const windowEnd = new Date(actual.fin.getTime() + TWO_DAYS_MS);
        const existentes = await prisma.turno.findMany({
          where: {
            id: { not: id },
            personalId: actual.personalId,
            estado: { not: "CANCELADO" },
            inicio: { lt: windowEnd },
            fin: { gt: windowStart },
          },
          select: { id: true, inicio: true, fin: true },
        });
        for (const ex of existentes) {
          if (hayChoqueFechas(actual, ex)) {
            return NextResponse.json(
              {
                error:
                  "No se puede reactivar: el personal ya tiene otro turno asignado en esa franja",
                conflictoId: ex.id,
              },
              { status: 409 }
            );
          }
        }
      }

      data.estado = estado;
    }

    if (body.notas !== undefined) {
      data.notas =
        typeof body.notas === "string" && body.notas.trim().length > 0
          ? body.notas.trim()
          : null;
    }

    const turno = await prisma.turno.update({
      where: { id },
      data,
      include: {
        cliente: { select: { id: true, nombre: true } },
        servicio: { select: { id: true, nombre: true, precio: true } },
        personal: { select: { id: true, nombre: true, rol: true } },
      },
    });

    return NextResponse.json({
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
    });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error PATCH /api/turnos/[id]:", err);
    return NextResponse.json(
      { error: "Error al actualizar el turno" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.turno.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error DELETE /api/turnos/[id]:", err);
    return NextResponse.json(
      { error: "Error al eliminar el turno" },
      { status: 500 }
    );
  }
}
