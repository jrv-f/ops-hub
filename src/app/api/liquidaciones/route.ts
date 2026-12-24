import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { liquidarTurnos } from "@/lib/liquidacion";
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

    const [liquidacionesRaw, personalActivo, turnosMes] = await Promise.all([
      prisma.liquidacion.findMany({
        where: { mes },
        include: {
          personal: {
            select: {
              id: true,
              nombre: true,
              rol: true,
              baseRate: true,
              overtimeRate: true,
            },
          },
        },
        orderBy: { creadoEn: "desc" },
      }),
      prisma.personal.findMany({
        where: { activo: true },
        orderBy: { nombre: "asc" },
      }),
      prisma.turno.findMany({
        where: {
          inicio: { gte: bounds.start, lt: bounds.end },
          estado: { not: "CANCELADO" },
        },
        select: { personalId: true, inicio: true, fin: true },
      }),
    ]);

    const turnosPorPersonal = new Map<
      string,
      Array<{ inicio: Date; fin: Date }>
    >();
    for (const t of turnosMes) {
      const list = turnosPorPersonal.get(t.personalId) ?? [];
      list.push({ inicio: t.inicio, fin: t.fin });
      turnosPorPersonal.set(t.personalId, list);
    }

    const liquidadaSet = new Set(liquidacionesRaw.map((l) => l.personalId));

    const resumenPersonal = personalActivo.map((p) => {
      const turnos = turnosPorPersonal.get(p.id) ?? [];
      const calc = liquidarTurnos({
        baseRate: Number(p.baseRate),
        overtimeRate: Number(p.overtimeRate),
        turnos,
      });
      return {
        personalId: p.id,
        nombre: p.nombre,
        rol: p.rol,
        baseRate: Number(p.baseRate),
        overtimeRate: Number(p.overtimeRate),
        turnosCount: turnos.length,
        horasRegulares: calc.regularHours,
        horasExtra: calc.overtimeHours,
        turnosNocturnos: calc.nightShifts,
        brutoEstimado: calc.gross,
        netoEstimado: calc.net,
        yaLiquidado: liquidadaSet.has(p.id),
      };
    });

    const liquidaciones = liquidacionesRaw.map((l) => ({
      id: l.id,
      personalId: l.personalId,
      mes: l.mes,
      horasRegulares: Number(l.horasRegulares),
      horasExtra: Number(l.horasExtra),
      turnosNocturnos: l.turnosNocturnos,
      bruto: Number(l.bruto),
      deducciones: Number(l.deducciones),
      neto: Number(l.neto),
      creadoEn: l.creadoEn.toISOString(),
      personal: {
        id: l.personal.id,
        nombre: l.personal.nombre,
        rol: l.personal.rol,
        baseRate: Number(l.personal.baseRate),
        overtimeRate: Number(l.personal.overtimeRate),
      },
    }));

    return NextResponse.json({
      mes,
      liquidaciones,
      resumenPersonal,
    });
  } catch (err) {
    console.error("Error GET /api/liquidaciones:", err);
    return NextResponse.json(
      { error: "Error al cargar liquidaciones" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const personalId =
      typeof body.personalId === "string" ? body.personalId.trim() : "";
    const mes = typeof body.mes === "string" ? body.mes.trim() : "";
    const deductions =
      body.deductions !== undefined ? Number(body.deductions) : 0;
    const nightBonus =
      body.nightBonus !== undefined ? Number(body.nightBonus) : 2500;
    const recalcular = Boolean(body.recalcular);

    if (!personalId) {
      return NextResponse.json(
        { error: "El personal es obligatorio" },
        { status: 400 }
      );
    }

    const bounds = getMonthBounds(mes);
    if (!bounds) {
      return NextResponse.json(
        { error: "Formato de mes inválido (usar YYYY-MM)" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(deductions) || deductions < 0) {
      return NextResponse.json(
        { error: "Las deducciones deben ser un número mayor o igual a 0" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(nightBonus) || nightBonus < 0) {
      return NextResponse.json(
        { error: "El bono nocturno debe ser un número mayor o igual a 0" },
        { status: 400 }
      );
    }

    const persona = await prisma.personal.findUnique({
      where: { id: personalId },
    });
    if (!persona) {
      return NextResponse.json(
        { error: "Personal no encontrado" },
        { status: 404 }
      );
    }

    const existente = await prisma.liquidacion.findUnique({
      where: { personalId_mes: { personalId, mes } },
    });

    if (existente && !recalcular) {
      return NextResponse.json(
        { error: "Ya existe una liquidación para ese personal en este mes" },
        { status: 409 }
      );
    }

    const turnos = await prisma.turno.findMany({
      where: {
        personalId,
        inicio: { gte: bounds.start, lt: bounds.end },
        estado: { not: "CANCELADO" },
      },
      select: { inicio: true, fin: true },
    });

    const calc = liquidarTurnos({
      baseRate: Number(persona.baseRate),
      overtimeRate: Number(persona.overtimeRate),
      turnos,
      nightBonus,
      deductions,
    });

    const saved = await prisma.liquidacion.upsert({
      where: { personalId_mes: { personalId, mes } },
      create: {
        personalId,
        mes,
        horasRegulares: calc.regularHours,
        horasExtra: calc.overtimeHours,
        turnosNocturnos: calc.nightShifts,
        bruto: calc.gross,
        deducciones: calc.deductions,
        neto: calc.net,
      },
      update: {
        horasRegulares: calc.regularHours,
        horasExtra: calc.overtimeHours,
        turnosNocturnos: calc.nightShifts,
        bruto: calc.gross,
        deducciones: calc.deductions,
        neto: calc.net,
      },
      include: {
        personal: {
          select: {
            id: true,
            nombre: true,
            rol: true,
            baseRate: true,
            overtimeRate: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        id: saved.id,
        personalId: saved.personalId,
        mes: saved.mes,
        horasRegulares: Number(saved.horasRegulares),
        horasExtra: Number(saved.horasExtra),
        turnosNocturnos: saved.turnosNocturnos,
        bruto: Number(saved.bruto),
        deducciones: Number(saved.deducciones),
        neto: Number(saved.neto),
        creadoEn: saved.creadoEn.toISOString(),
        personal: {
          id: saved.personal.id,
          nombre: saved.personal.nombre,
          rol: saved.personal.rol,
          baseRate: Number(saved.personal.baseRate),
          overtimeRate: Number(saved.personal.overtimeRate),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error POST /api/liquidaciones:", err);
    return NextResponse.json(
      { error: "Error al generar la liquidación" },
      { status: 500 }
    );
  }
}
