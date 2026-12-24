import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPrismaCode } from "@/lib/format";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEL_RE = /^[0-9+\-\s()]{6,20}$/;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;

    const data: {
      nombre?: string;
      email?: string;
      telefono?: string;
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

    if (body.email !== undefined) {
      const email = typeof body.email === "string" ? body.email.trim() : "";
      if (!EMAIL_RE.test(email)) {
        return NextResponse.json(
          { error: "El email no tiene un formato válido" },
          { status: 400 }
        );
      }
      data.email = email;
    }

    if (body.telefono !== undefined) {
      const telefono =
        typeof body.telefono === "string" ? body.telefono.trim() : "";
      if (!TEL_RE.test(telefono)) {
        return NextResponse.json(
          { error: "El teléfono no tiene un formato válido" },
          { status: 400 }
        );
      }
      data.telefono = telefono;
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

    const cliente = await prisma.cliente.update({
      where: { id },
      data,
      include: { _count: { select: { turnos: true } } },
    });

    return NextResponse.json(cliente);
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }
    if (isPrismaCode(err, "P2002")) {
      return NextResponse.json(
        { error: "Ya existe un cliente con ese email" },
        { status: 409 }
      );
    }
    console.error("Error PATCH /api/clientes/[id]:", err);
    return NextResponse.json(
      { error: "Error al actualizar el cliente" },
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
    const turnosCount = await prisma.turno.count({ where: { clienteId: id } });
    if (turnosCount > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar un cliente con turnos asociados" },
        { status: 409 }
      );
    }

    await prisma.cliente.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isPrismaCode(err, "P2025")) {
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }
    console.error("Error DELETE /api/clientes/[id]:", err);
    return NextResponse.json(
      { error: "Error al eliminar el cliente" },
      { status: 500 }
    );
  }
}
