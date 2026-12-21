"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDaysUTC, getPrevYearMonth } from "@/lib/utils";

const workspaceParamsSchema = z.object({
  companyId: z.string().min(1).max(128),
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido (use YYYY-MM)"),
});
import type {
  CompanyDTO,
  CompanyWorkspaceDTO,
  EmployeeDTO,
  MonthConfigDTO,
  ScheduleEntryDTO,
  ShiftDTO,
} from "@/types/domain";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Não autenticado");
  }
  return session.user.id;
}

export async function getUserCompanies(): Promise<CompanyDTO[]> {
  const userId = await requireUserId();
  const rows = await prisma.company.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((c) => ({
    id: c.id,
    userId: c.userId,
    name: c.name,
    cnpj: c.cnpj,
    address: c.address,
    cityState: c.cityState,
    representativeName: c.representativeName,
    representativeRole: c.representativeRole,
    activityType: c.activityType,
    extraHourPct: c.extraHourPct,
    nightExtraPct: c.nightExtraPct,
    nightMode: c.nightMode,
    logoDataUrl: c.logoDataUrl ?? null,
  }));
}

export async function getCompanyWorkspace(
  companyId: string,
  yearMonth: string
): Promise<CompanyWorkspaceDTO> {
  const userId = await requireUserId();
  const params = workspaceParamsSchema.parse({ companyId, yearMonth });

  const company = await prisma.company.findFirst({
    where: { id: params.companyId, userId },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const [shiftsRows, employeesRows, monthConfigRow] = await Promise.all([
    prisma.shift.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.employee.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.monthConfig.findUnique({
      where: {
        companyId_yearMonth: {
          companyId: company.id,
          yearMonth,
        },
      },
    }),
  ]);

  const employeeIds = employeesRows.map((e) => e.id);
  const firstDayOfMonth = `${yearMonth}-01`;
  const prevWindowStart = addDaysUTC(firstDayOfMonth, -7);
  const prevYearMonth = getPrevYearMonth(yearMonth);
  const nextMonthStart = (() => {
    const [y, m] = yearMonth.split("-").map(Number);
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    return `${nextY}-${String(nextM).padStart(2, "0")}-01`;
  })();

  const [entriesRows, prevEntriesRows] =
    employeeIds.length > 0
      ? await Promise.all([
          prisma.scheduleEntry.findMany({
            where: {
              employeeId: { in: employeeIds },
              date: {
                gte: firstDayOfMonth,
                lt: nextMonthStart,
              },
            },
            orderBy: { date: "asc" },
          }),
          prisma.scheduleEntry.findMany({
            where: {
              employeeId: { in: employeeIds },
              date: {
                gte: prevWindowStart,
                lt: firstDayOfMonth,
              },
            },
            orderBy: { date: "asc" },
          }),
        ])
      : [[], []];

  // Se não houver prevEntries na janela de 7 dias, checa apenas se precisamos manter o retorno tipado
  void prevYearMonth;

  const companyDTO: CompanyDTO = {
    id: company.id,
    userId: company.userId,
    name: company.name,
    cnpj: company.cnpj,
    address: company.address,
    cityState: company.cityState,
    representativeName: company.representativeName,
    representativeRole: company.representativeRole,
    activityType: company.activityType,
    extraHourPct: company.extraHourPct,
    nightExtraPct: company.nightExtraPct,
    nightMode: company.nightMode,
    logoDataUrl: company.logoDataUrl ?? null,
  };

  const shifts: ShiftDTO[] = shiftsRows.map((s) => ({
    id: s.id,
    companyId: s.companyId,
    code: s.code,
    name: s.name,
    startTime: s.startTime,
    endTime: s.endTime,
    breakMinutes: s.breakMinutes,
  }));

  const employees: EmployeeDTO[] = employeesRows.map((e) => ({
    id: e.id,
    companyId: e.companyId,
    name: e.name,
    cpf: e.cpf,
    role: e.role,
    admissionDate: e.admissionDate,
    salary: e.salary,
    customWeeklyHours: e.customWeeklyHours,
    defaultShiftId: e.defaultShiftId,
    isWoman: e.isWoman,
    regime: e.regime,
  }));

  const monthConfig: MonthConfigDTO = monthConfigRow
    ? {
        id: monthConfigRow.id,
        companyId: monthConfigRow.companyId,
        yearMonth: monthConfigRow.yearMonth,
        ruleMode: monthConfigRow.ruleMode,
        allow8h24: monthConfigRow.allow8h24,
        hasCompensationAgreement: monthConfigRow.hasCompensationAgreement,
        allowSpreadRest: monthConfigRow.allowSpreadRest,
        customHolidays: monthConfigRow.customHolidays,
        removedHolidays: monthConfigRow.removedHolidays,
      }
    : {
        companyId: company.id,
        yearMonth,
        ruleMode: "AUTO",
        allow8h24: false,
        hasCompensationAgreement: false,
        allowSpreadRest: false,
        customHolidays: [],
        removedHolidays: [],
      };

  const mapEntry = (r: (typeof entriesRows)[number]): ScheduleEntryDTO => ({
    id: r.id,
    employeeId: r.employeeId,
    date: r.date,
    type: r.type,
    shiftId: r.shiftId,
    customStart: r.customStart,
    customEnd: r.customEnd,
    customBreak: r.customBreak,
  });

  return {
    company: companyDTO,
    shifts,
    employees,
    monthConfig,
    entries: entriesRows.map(mapEntry),
    prevEntries: prevEntriesRows.map(mapEntry),
  };
}
