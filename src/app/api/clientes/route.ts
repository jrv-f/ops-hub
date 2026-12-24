import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPrismaCode } from "@/lib/format";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEL_RE = /^[0-9+\-\s()]{6,20}$/;

export async function GET() {
  try {
    const clientes = await prisma.cliente.findMany({
      orderBy: { creadoEn: "desc" },
      include: {
        _count: { select: { turnos: true } },
      },
    });
    return NextResponse.json(clientes);
  } catch (err) {
    console.error("Error GET /api/clientes:", err);
    return NextResponse.json(
      { error: "Error al listar clientes" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const telefono =
      typeof body.telefono === "string" ? body.telefono.trim() : "";

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre es obligatorio" },
        { status: 400 }
      );
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "El email no tiene un formato válido" },
        { status: 400 }
      );
    }
    if (!TEL_RE.test(telefono)) {
      return NextResponse.json(
        { error: "El teléfono no tiene un formato válido (6-20 caracteres)" },
        { status: 400 }
      );
    }

    const cliente = await prisma.cliente.create({
      data: { nombre, email, telefono, activo: true },
      include: { _count: { select: { turnos: true } } },
    });

    return NextResponse.json(cliente, { status: 201 });
  } catch (err) {
    if (isPrismaCode(err, "P2002")) {
      return NextResponse.json(
        { error: "Ya existe un cliente con ese email" },
        { status: 409 }
      );
    }
    console.error("Error POST /api/clientes:", err);
    return NextResponse.json(
      { error: "Error al crear el cliente" },
      { status: 500 }
    );
  }
}
