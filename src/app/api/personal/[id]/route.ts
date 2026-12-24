import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPrismaCode } from "@/lib/format";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;

    const data: {
      nombre?: string;
      rol?: string;
      baseRate?: number;
      overtimeRate?: number;
      activo?: boolean;
    } = {};

    if (body.nombre !== undefined) {
      const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
      if (!nombre) {
        return NextResponse.json(
          { error: "El nombre no puede estar vacío" },
          { status: 400 }
        );
      }
      data.nombre = nombre;
    }

    if (body.rol !== undefined) {
      const rol = typeof body.rol === "string" ? body.rol.trim() : "";
      if (!rol) {
        return NextResponse.json(
          { error: "El rol no puede estar vacío" },
          { status: 400 }
        );
      }
      data.rol = rol;
    }

    if (body.baseRate !== undefined) {
      const baseRate = Number(body.baseRate);
      if (!Number.isFinite(baseRate) || baseRate <= 0) {
        return NextResponse.json(
          { error: "La tarifa base debe ser mayor a 0" },
          { status: 400 }
        );
      }
      data.baseRate = baseRate;
    }

    if (body.overtimeRate !== undefined) {
      const overtimeRate = Number(body.overtimeRate);
      if (!Number.isFinite(overtimeRate) || overtimeRate < 0) {
        return NextResponse.json(
          { error: "La tarifa extra debe ser mayor o igual a 0" },
          { status: 400 }
        );
      }
      data.overtimeRate = overtimeRate;
    }

    if (body.activo !== undefined) {
      if (typeof body.activo !== "boolean") {
        return NextResponse.json(
          { error: "El campo activo debe ser booleano" },
          { status: 400 }
        );
      }
      data.activo = body.activo;
    }

    const persona = await prisma.personal.update({
      where: { id },
      data,
      include: {
        _count: { select: { turnos: true, liquidaciones: true } },
      },
    });

    return NextResponse.json({
      id: persona.id,
      nombre: persona.nombre,
      rol: persona.rol,
      baseRate: Number(persona.baseRate),
      overtimeRate: Number(persona.overtimeRate),
      activo: persona.activo,
      _count: persona._count,
    });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Personal no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error PATCH /api/personal/[id]:", err);
    return NextResponse.json(
      { error: "Error al actualizar personal" },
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
    const [turnosCount, liqCount] = await Promise.all([
      prisma.turno.count({ where: { personalId: id } }),
      prisma.liquidacion.count({ where: { personalId: id } }),
    ]);

    if (turnosCount > 0 || liqCount > 0) {
      return NextResponse.json(
        {
          error:
            "No se puede eliminar personal con turnos o liquidaciones asociadas",
        },
        { status: 409 }
      );
    }

    await prisma.personal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Personal no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error DELETE /api/personal/[id]:", err);
    return NextResponse.json(
      { error: "Error al eliminar personal" },
      { status: 500 }
    );
  }
}
