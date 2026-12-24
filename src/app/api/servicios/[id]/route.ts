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
      descripcion?: string | null;
      precio?: number;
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

    if (body.descripcion !== undefined) {
      data.descripcion =
        typeof body.descripcion === "string" && body.descripcion.trim().length > 0
          ? body.descripcion.trim()
          : null;
    }

    if (body.precio !== undefined) {
      const precio = Number(body.precio);
      if (!Number.isFinite(precio) || precio <= 0) {
        return NextResponse.json(
          { error: "El precio debe ser un número mayor a 0" },
          { status: 400 }
        );
      }
      data.precio = precio;
    }

    const servicio = await prisma.servicio.update({
      where: { id },
      data,
      include: { _count: { select: { turnos: true } } },
    });

    return NextResponse.json({
      id: servicio.id,
      nombre: servicio.nombre,
      descripcion: servicio.descripcion,
      precio: Number(servicio.precio),
      _count: servicio._count,
    });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Servicio no encontrado" },
        { status: 404 }
      );
    }
    if (isPrismaCode(err, "P2002")) {
      return NextResponse.json(
        { error: "Ya existe un servicio con ese nombre" },
        { status: 409 }
      );
    }
    console.error("Error PATCH /api/servicios/[id]:", err);
    return NextResponse.json(
      { error: "Error al actualizar el servicio" },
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
    const turnosCount = await prisma.turno.count({ where: { servicioId: id } });
    if (turnosCount > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar un servicio con turnos asociados" },
        { status: 409 }
      );
    }

    await prisma.servicio.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Servicio no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error DELETE /api/servicios/[id]:", err);
    return NextResponse.json(
      { error: "Error al eliminar el servicio" },
      { status: 500 }
    );
  }
}
