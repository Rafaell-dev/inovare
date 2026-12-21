"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMonthDays, getPrevYearMonth } from "@/lib/utils";
import type { MonthConfigDTO, ScheduleEntryDTO } from "@/types/domain";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Não autenticado");
  }
  return session.user.id;
}

const monthConfigSchema = z.object({
  companyId: z.string().min(1),
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  ruleMode: z.enum(["AUTO", "PRE_2026", "TRANSITION_42", "FINAL_40"]),
  allow8h24: z.boolean(),
  hasCompensationAgreement: z.boolean(),
  allowSpreadRest: z.boolean(),
  customHolidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).default([]),
  removedHolidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).default([]),
});

const entrySchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["WORK", "OFF", "HOLIDAY_OFF", "VACATION", "LEAVE"]),
  shiftId: z.string().nullable().optional(),
  customStart: z.string().nullable().optional(),
  customEnd: z.string().nullable().optional(),
  customBreak: z.number().int().min(0).max(480).nullable().optional(),
});

export async function upsertMonthConfig(
  input: z.input<typeof monthConfigSchema>
): Promise<MonthConfigDTO> {
  const userId = await requireUserId();
  const data = monthConfigSchema.parse(input);

  const company = await prisma.company.findFirst({
    where: { id: data.companyId, userId },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const saved = await prisma.monthConfig.upsert({
    where: {
      companyId_yearMonth: {
        companyId: company.id,
        yearMonth: data.yearMonth,
      },
    },
    update: {
      ruleMode: data.ruleMode,
      allow8h24: data.allow8h24,
      hasCompensationAgreement: data.hasCompensationAgreement,
      allowSpreadRest: data.allowSpreadRest,
      customHolidays: data.customHolidays,
      removedHolidays: data.removedHolidays,
    },
    create: {
      companyId: company.id,
      yearMonth: data.yearMonth,
      ruleMode: data.ruleMode,
      allow8h24: data.allow8h24,
      hasCompensationAgreement: data.hasCompensationAgreement,
      allowSpreadRest: data.allowSpreadRest,
      customHolidays: data.customHolidays,
      removedHolidays: data.removedHolidays,
    },
  });

  revalidatePath("/");
  return {
    id: saved.id,
    companyId: saved.companyId,
    yearMonth: saved.yearMonth,
    ruleMode: saved.ruleMode,
    allow8h24: saved.allow8h24,
    hasCompensationAgreement: saved.hasCompensationAgreement,
    allowSpreadRest: saved.allowSpreadRest,
    customHolidays: saved.customHolidays,
    removedHolidays: saved.removedHolidays,
  };
}

export async function upsertScheduleEntry(
  input: z.input<typeof entrySchema>
): Promise<ScheduleEntryDTO> {
  const userId = await requireUserId();
  const data = entrySchema.parse(input);

  const employee = await prisma.employee.findFirst({
    where: { id: data.employeeId, company: { userId } },
  });
  if (!employee) {
    throw new Error("Funcionário não encontrado ou sem permissão.");
  }

  let validShiftId: string | null = null;
  if (data.shiftId) {
    const shift = await prisma.shift.findFirst({
      where: { id: data.shiftId, companyId: employee.companyId },
    });
    if (shift) validShiftId = shift.id;
  }

  const saved = await prisma.scheduleEntry.upsert({
    where: {
      employeeId_date: {
        employeeId: employee.id,
        date: data.date,
      },
    },
    update: {
      type: data.type,
      shiftId: validShiftId,
      customStart: data.customStart ?? null,
      customEnd: data.customEnd ?? null,
      customBreak: data.customBreak ?? null,
    },
    create: {
      employeeId: employee.id,
      date: data.date,
      type: data.type,
      shiftId: validShiftId,
      customStart: data.customStart ?? null,
      customEnd: data.customEnd ?? null,
      customBreak: data.customBreak ?? null,
    },
  });

  revalidatePath("/");
  return {
    id: saved.id,
    employeeId: saved.employeeId,
    date: saved.date,
    type: saved.type,
    shiftId: saved.shiftId,
    customStart: saved.customStart,
    customEnd: saved.customEnd,
    customBreak: saved.customBreak,
  };
}

export async function bulkUpsertScheduleEntries(
  companyId: string,
  rawEntries: Array<z.input<typeof entrySchema>>
): Promise<ScheduleEntryDTO[]> {
  const userId = await requireUserId();
  const entries = z.array(entrySchema).max(5000).parse(rawEntries);
  if (entries.length === 0) return [];

  const company = await prisma.company.findFirst({
    where: { id: companyId, userId },
    include: {
      employees: { select: { id: true } },
      shifts: { select: { id: true } },
    },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const allowedEmpIds = new Set(company.employees.map((e) => e.id));
  const allowedShiftIds = new Set(company.shifts.map((s) => s.id));

  const validEntries = entries.filter((e) => allowedEmpIds.has(e.employeeId));
  if (validEntries.length === 0) return [];

  const savedRows = await prisma.$transaction(
    validEntries.map((e) => {
      const shiftId =
        e.shiftId && allowedShiftIds.has(e.shiftId) ? e.shiftId : null;
      return prisma.scheduleEntry.upsert({
        where: {
          employeeId_date: {
            employeeId: e.employeeId,
            date: e.date,
          },
        },
        update: {
          type: e.type,
          shiftId,
          customStart: e.customStart ?? null,
          customEnd: e.customEnd ?? null,
          customBreak: e.customBreak ?? null,
        },
        create: {
          employeeId: e.employeeId,
          date: e.date,
          type: e.type,
          shiftId,
          customStart: e.customStart ?? null,
          customEnd: e.customEnd ?? null,
          customBreak: e.customBreak ?? null,
        },
      });
    })
  );

  revalidatePath("/");
  return savedRows.map((s) => ({
    id: s.id,
    employeeId: s.employeeId,
    date: s.date,
    type: s.type,
    shiftId: s.shiftId,
    customStart: s.customStart,
    customEnd: s.customEnd,
    customBreak: s.customBreak,
  }));
}

export async function deleteScheduleEntry(
  employeeId: string,
  date: string
): Promise<void> {
  const userId = await requireUserId();
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, company: { userId } },
  });
  if (!employee) {
    throw new Error("Funcionário não encontrado ou sem permissão.");
  }

  await prisma.scheduleEntry.deleteMany({
    where: { employeeId: employee.id, date },
  });
  revalidatePath("/");
}

export async function clearMonthSchedule(
  companyId: string,
  yearMonth: string,
  employeeId?: string
): Promise<void> {
  const userId = await requireUserId();
  const company = await prisma.company.findFirst({
    where: { id: companyId, userId },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const start = `${yearMonth}-01`;
  const [y, m] = yearMonth.split("-").map(Number);
  const nextMonthStart = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;

  await prisma.scheduleEntry.deleteMany({
    where: {
      employee: {
        companyId: company.id,
        ...(employeeId ? { id: employeeId } : {}),
      },
      date: {
        gte: start,
        lt: nextMonthStart,
      },
    },
  });

  revalidatePath("/");
}

export async function copyPreviousMonthSchedule(
  companyId: string,
  targetYearMonth: string
): Promise<ScheduleEntryDTO[]> {
  const userId = await requireUserId();
  const company = await prisma.company.findFirst({
    where: { id: companyId, userId },
    include: { employees: { select: { id: true } } },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const empIds = company.employees.map((e) => e.id);
  if (empIds.length === 0) return [];

  const prevYM = getPrevYearMonth(targetYearMonth);
  const prevDays = getMonthDays(prevYM);
  const targetDays = getMonthDays(targetYearMonth);

  const prevEntries = await prisma.scheduleEntry.findMany({
    where: {
      employeeId: { in: empIds },
      date: {
        gte: prevDays[0],
        lte: prevDays[prevDays.length - 1],
      },
    },
  });

  if (prevEntries.length === 0) return [];

  // Copia o padrão por dia do mês, ignorando FR (feriados não são levados)
  const byEmployee = new Map<string, typeof prevEntries>();
  for (const en of prevEntries) {
    const arr = byEmployee.get(en.employeeId) ?? [];
    arr.push(en);
    byEmployee.set(en.employeeId, arr);
  }

  const ops = [];
  for (const [empId, list] of byEmployee.entries()) {
    const byDay = new Map<number, (typeof list)[number]>();
    for (const item of list) {
      const dayNum = Number(item.date.split("-")[2]);
      byDay.set(dayNum, item);
    }

    for (let i = 0; i < targetDays.length; i++) {
      const targetDate = targetDays[i];
      const sourceDay = ((i) % prevDays.length) + 1;
      const src = byDay.get(sourceDay);
      if (!src) continue;

      const mappedType = src.type === "HOLIDAY_OFF" ? "WORK" : src.type;
      ops.push(
        prisma.scheduleEntry.upsert({
          where: {
            employeeId_date: { employeeId: empId, date: targetDate },
          },
          update: {
            type: mappedType,
            shiftId: mappedType === "WORK" ? src.shiftId : null,
            customStart: mappedType === "WORK" ? src.customStart : null,
            customEnd: mappedType === "WORK" ? src.customEnd : null,
            customBreak: mappedType === "WORK" ? src.customBreak : null,
          },
          create: {
            employeeId: empId,
            date: targetDate,
            type: mappedType,
            shiftId: mappedType === "WORK" ? src.shiftId : null,
            customStart: mappedType === "WORK" ? src.customStart : null,
            customEnd: mappedType === "WORK" ? src.customEnd : null,
            customBreak: mappedType === "WORK" ? src.customBreak : null,
          },
        })
      );
    }
  }

  const saved = ops.length > 0 ? await prisma.$transaction(ops) : [];
  revalidatePath("/");

  return saved.map((s) => ({
    id: s.id,
    employeeId: s.employeeId,
    date: s.date,
    type: s.type,
    shiftId: s.shiftId,
    customStart: s.customStart,
    customEnd: s.customEnd,
    customBreak: s.customBreak,
  }));
}
