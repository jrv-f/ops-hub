import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPrismaCode } from "@/lib/format";

export async function GET() {
  try {
    const servicios = await prisma.servicio.findMany({
      orderBy: { nombre: "asc" },
      include: { _count: { select: { turnos: true } } },
    });
    return NextResponse.json(
      servicios.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        descripcion: s.descripcion,
        precio: Number(s.precio),
        _count: s._count,
      }))
    );
  } catch (err) {
    console.error("Error GET /api/servicios:", err);
    return NextResponse.json(
      { error: "Error al listar servicios" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const descripcion =
      typeof body.descripcion === "string" && body.descripcion.trim().length > 0
        ? body.descripcion.trim()
        : null;
    const precio = Number(body.precio);

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del servicio es obligatorio" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      return NextResponse.json(
        { error: "El precio debe ser un número mayor a 0" },
        { status: 400 }
      );
    }

    const servicio = await prisma.servicio.create({
      data: { nombre, descripcion, precio },
      include: { _count: { select: { turnos: true } } },
    });

    return NextResponse.json(
      {
        id: servicio.id,
        nombre: servicio.nombre,
        descripcion: servicio.descripcion,
        precio: Number(servicio.precio),
        _count: servicio._count,
      },
      { status: 201 }
    );
  } catch (err) {
    if (isPrismaCode(err, "P2002")) {
      return NextResponse.json(
        { error: "Ya existe un servicio con ese nombre" },
        { status: 409 }
      );
    }
    console.error("Error POST /api/servicios:", err);
    return NextResponse.json(
      { error: "Error al crear el servicio" },
      { status: 500 }
    );
  }
}
