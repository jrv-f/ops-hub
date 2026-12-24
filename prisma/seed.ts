import { PrismaClient, EstadoTurno } from "@prisma/client";

const prisma = new PrismaClient();

function mesStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

async function main() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const prevMonthDate = new Date(year, month - 1, 1);
  const prevMes = mesStr(prevMonthDate);

  const clientesData = [
    {
      nombre: "Estudio Contable Sur",
      email: "administracion@estudiosur.com.ar",
      telefono: "+54 11 4321-1001",
    },
    {
      nombre: "Clínica Belgrano",
      email: "operaciones@clinicabelgrano.com.ar",
      telefono: "+54 11 4780-2200",
    },
    {
      nombre: "Logística Palermo SRL",
      email: "coordinacion@logisticapalermo.com.ar",
      telefono: "+54 11 4832-3310",
    },
    {
      nombre: "Café Microcentro",
      email: "gerencia@cafemicrocentro.com.ar",
      telefono: "+54 11 4394-4455",
    },
    {
      nombre: "Consorcio Libertador",
      email: "consorcio@libertador2400.com.ar",
      telefono: "+54 11 4771-5560",
    },
    {
      nombre: "Distribuidora Norte",
      email: "compras@distribuidoranorte.com.ar",
      telefono: "+54 11 4796-6677",
    },
  ];

  const clientes = [];
  for (const c of clientesData) {
    const saved = await prisma.cliente.upsert({
      where: { email: c.email },
      update: { nombre: c.nombre, telefono: c.telefono, activo: true },
      create: c,
    });
    clientes.push(saved);
  }

  const serviciosData = [
    {
      nombre: "Limpieza de Oficinas",
      descripcion: "Limpieza integral de espacios de trabajo y sanitarios",
      precio: 42000,
    },
    {
      nombre: "Mantenimiento Preventivo IT",
      descripcion: "Revisión de redes, puestos de trabajo y backups",
      precio: 68000,
    },
    {
      nombre: "Seguridad Nocturna",
      descripcion: "Cobertura y ronda de vigilancia en horario nocturno",
      precio: 75000,
    },
    {
      nombre: "Soporte Administrativo",
      descripcion: "Carga de comprobantes, archivo y gestión operativa",
      precio: 51000,
    },
  ];

  const servicios = [];
  for (const s of serviciosData) {
    const saved = await prisma.servicio.upsert({
      where: { nombre: s.nombre },
      update: { descripcion: s.descripcion, precio: s.precio },
      create: s,
    });
    servicios.push(saved);
  }

  // Idempotente por nombre porque Personal no tiene campo único.
  const personalData = [
    {
      nombre: "Lucía Fernández",
      rol: "Supervisora de Operaciones",
      baseRate: 6200,
      overtimeRate: 9300,
    },
    {
      nombre: "Martín Gómez",
      rol: "Técnico IT",
      baseRate: 7500,
      overtimeRate: 11250,
    },
    {
      nombre: "Sofía Romero",
      rol: "Especialista de Limpieza",
      baseRate: 4800,
      overtimeRate: 7200,
    },
    {
      nombre: "Diego Peralta",
      rol: "Guardia Nocturno",
      baseRate: 5400,
      overtimeRate: 8100,
    },
  ];

  const personal = [];
  for (const p of personalData) {
    const existing = await prisma.personal.findFirst({
      where: { nombre: p.nombre },
    });
    if (existing) {
      const updated = await prisma.personal.update({
        where: { id: existing.id },
        data: {
          rol: p.rol,
          baseRate: p.baseRate,
          overtimeRate: p.overtimeRate,
          activo: true,
        },
      });
      personal.push(updated);
    } else {
      const created = await prisma.personal.create({ data: p });
      personal.push(created);
    }
  }

  // Solo carga turnos iniciales en base vacía para evitar duplicar al re-ejecutar seed.
  const existingTurnos = await prisma.turno.count();
  if (existingTurnos === 0) {
    const dt = (day: number, hour: number, minute = 0) =>
      new Date(year, month, day, hour, minute, 0, 0);

    await prisma.turno.createMany({
      data: [
        {
          clienteId: clientes[0].id,
          servicioId: servicios[3].id,
          personalId: personal[0].id,
          inicio: dt(2, 9),
          fin: dt(2, 13),
          estado: EstadoTurno.COMPLETADO,
          notas: "Cierre administrativo quincenal",
        },
        {
          clienteId: clientes[1].id,
          servicioId: servicios[1].id,
          personalId: personal[1].id,
          inicio: dt(3, 8),
          fin: dt(3, 14),
          estado: EstadoTurno.COMPLETADO,
          notas: "Mantenimiento de servidor y UPS",
        },
        {
          clienteId: clientes[2].id,
          servicioId: servicios[0].id,
          personalId: personal[2].id,
          inicio: dt(4, 7),
          fin: dt(4, 12),
          estado: EstadoTurno.COMPLETADO,
        },
        {
          clienteId: clientes[4].id,
          servicioId: servicios[2].id,
          personalId: personal[3].id,
          inicio: dt(5, 22),
          fin: dt(6, 6),
          estado: EstadoTurno.COMPLETADO,
          notas: "Ronda nocturna completa",
        },
        {
          clienteId: clientes[3].id,
          servicioId: servicios[0].id,
          personalId: personal[2].id,
          inicio: dt(8, 14),
          fin: dt(8, 18),
          estado: EstadoTurno.COMPLETADO,
        },
        {
          clienteId: clientes[5].id,
          servicioId: servicios[1].id,
          personalId: personal[1].id,
          inicio: dt(10, 9),
          fin: dt(10, 15),
          estado: EstadoTurno.PROGRAMADO,
        },
        {
          clienteId: clientes[0].id,
          servicioId: servicios[3].id,
          personalId: personal[0].id,
          inicio: dt(25, 10),
          fin: dt(25, 16),
          estado: EstadoTurno.PROGRAMADO,
        },
        {
          clienteId: clientes[2].id,
          servicioId: servicios[2].id,
          personalId: personal[3].id,
          inicio: dt(26, 21),
          fin: dt(27, 5),
          estado: EstadoTurno.PROGRAMADO,
          notas: "Custodia nocturna depósito",
        },
        {
          clienteId: clientes[1].id,
          servicioId: servicios[0].id,
          personalId: personal[2].id,
          inicio: dt(27, 8),
          fin: dt(27, 13),
          estado: EstadoTurno.PROGRAMADO,
        },
        {
          clienteId: clientes[4].id,
          servicioId: servicios[3].id,
          personalId: personal[0].id,
          inicio: dt(27, 14),
          fin: dt(27, 18),
          estado: EstadoTurno.PROGRAMADO,
        },
      ],
    });
  }

  await prisma.liquidacion.upsert({
    where: {
      personalId_mes: {
        personalId: personal[0].id,
        mes: prevMes,
      },
    },
    update: {},
    create: {
      personalId: personal[0].id,
      mes: prevMes,
      horasRegulares: 160,
      horasExtra: 8,
      turnosNocturnos: 0,
      bruto: 1066400,
      deducciones: 181288,
      neto: 885112,
    },
  });

  console.log(
    `Seed completado: ${clientes.length} clientes, ${servicios.length} servicios, ${personal.length} empleados, mes liquidación previa ${prevMes}.`
  );
}

main()
  .catch((err) => {
    console.error("Error ejecutando seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
