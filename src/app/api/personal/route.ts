import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const personal = await prisma.personal.findMany({
      orderBy: { nombre: "asc" },
      include: {
        _count: { select: { turnos: true, liquidaciones: true } },
      },
    });
    return NextResponse.json(
      personal.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        rol: p.rol,
        baseRate: Number(p.baseRate),
        overtimeRate: Number(p.overtimeRate),
        activo: p.activo,
        _count: p._count,
      }))
    );
  } catch (err) {
    console.error("Error GET /api/personal:", err);
    return NextResponse.json(
      { error: "Error al listar personal" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const rol = typeof body.rol === "string" ? body.rol.trim() : "";
    const baseRate = Number(body.baseRate);
    const overtimeRate = Number(body.overtimeRate);

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre es obligatorio" },
        { status: 400 }
      );
    }
    if (!rol) {
      return NextResponse.json(
        { error: "El rol es obligatorio" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(baseRate) || baseRate <= 0) {
      return NextResponse.json(
        { error: "La tarifa base debe ser mayor a 0" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(overtimeRate) || overtimeRate < 0) {
      return NextResponse.json(
        { error: "La tarifa extra debe ser mayor o igual a 0" },
        { status: 400 }
      );
    }

    const persona = await prisma.personal.create({
      data: { nombre, rol, baseRate, overtimeRate, activo: true },
      include: {
        _count: { select: { turnos: true, liquidaciones: true } },
      },
    });

    return NextResponse.json(
      {
        id: persona.id,
        nombre: persona.nombre,
        rol: persona.rol,
        baseRate: Number(persona.baseRate),
        overtimeRate: Number(persona.overtimeRate),
        activo: persona.activo,
        _count: persona._count,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error POST /api/personal:", err);
    return NextResponse.json(
      { error: "Error al crear personal" },
      { status: 500 }
    );
  }
}
