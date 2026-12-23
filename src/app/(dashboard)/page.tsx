import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ConnectedDashboard } from "@/components/layout/connected-dashboard";
import {
  addDaysUTC,
  getCurrentYearMonth,
  getPrevYearMonth,
} from "@/lib/utils";
import type { CompanyDTO, CompanyWorkspaceDTO } from "@/types/domain";

export const dynamic = "force-dynamic";

function serializeCompany(c: {
  id: string;
  userId: string;
  name: string;
  cnpj: string;
  address: string;
  cityState: string;
  representativeName: string;
  representativeRole: string;
  activityType: CompanyDTO["activityType"];
  extraHourPct: number;
  nightExtraPct: number;
  nightMode: CompanyDTO["nightMode"];
  logoDataUrl: string | null;
}): CompanyDTO {
  return {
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
  };
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/api/session/expired");
  }

  const userId = session.user.id;
  const yearMonth = getCurrentYearMonth();

  let companies = await prisma.company.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  if (companies.length === 0) {
    const created = await prisma.company.create({
      data: {
        userId,
        name: "Minha Empresa",
        cityState: "Garanhuns/PE",
        activityType: "GERAL",
        extraHourPct: 50,
        nightExtraPct: 20,
        shifts: {
          create: [
            {
              code: "M",
              name: "Comercial",
              startTime: "08:00",
              endTime: "17:00",
              breakMinutes: 60,
            },
            {
              code: "T",
              name: "Tarde",
              startTime: "13:00",
              endTime: "21:24",
              breakMinutes: 60,
            },
            {
              code: "N",
              name: "Noite",
              startTime: "22:00",
              endTime: "05:00",
              breakMinutes: 60,
            },
            {
              code: "P",
              name: "Plantão 12h",
              startTime: "07:00",
              endTime: "19:00",
              breakMinutes: 60,
            },
          ],
        },
      },
    });
    companies = [created];
  }

  const activeCompany = companies[0];
  const prevYm = getPrevYearMonth(yearMonth);
  const firstDayOfMonth = `${yearMonth}-01`;
  const prevWindowStart = addDaysUTC(firstDayOfMonth, -7);

  const [shifts, employees, monthConfigDb, entriesDb, prevEntriesDb] =
    await Promise.all([
      prisma.shift.findMany({
        where: { companyId: activeCompany.id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.employee.findMany({
        where: { companyId: activeCompany.id },
        orderBy: { name: "asc" },
      }),
      prisma.monthConfig.findUnique({
        where: {
          companyId_yearMonth: {
            companyId: activeCompany.id,
            yearMonth,
          },
        },
      }),
      prisma.scheduleEntry.findMany({
        where: {
          employee: { companyId: activeCompany.id },
          date: { startsWith: `${yearMonth}-` },
        },
        orderBy: { date: "asc" },
      }),
      prisma.scheduleEntry.findMany({
        where: {
          employee: { companyId: activeCompany.id },
          date: {
            gte: prevWindowStart,
            lt: firstDayOfMonth,
            startsWith: `${prevYm}-`,
          },
        },
        orderBy: { date: "asc" },
      }),
    ]);

  const initialWorkspace: CompanyWorkspaceDTO = {
    company: serializeCompany(activeCompany),
    shifts: shifts.map((s) => ({
      id: s.id,
      companyId: s.companyId,
      code: s.code,
      name: s.name,
      startTime: s.startTime,
      endTime: s.endTime,
      breakMinutes: s.breakMinutes,
    })),
    employees: employees.map((e) => ({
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
    })),
    monthConfig: monthConfigDb
      ? {
          id: monthConfigDb.id,
          companyId: monthConfigDb.companyId,
          yearMonth: monthConfigDb.yearMonth,
          ruleMode: monthConfigDb.ruleMode,
          allow8h24: monthConfigDb.allow8h24,
          hasCompensationAgreement: monthConfigDb.hasCompensationAgreement,
          allowSpreadRest: monthConfigDb.allowSpreadRest,
          customHolidays: monthConfigDb.customHolidays,
          removedHolidays: monthConfigDb.removedHolidays,
        }
      : {
          companyId: activeCompany.id,
          yearMonth,
          ruleMode: "AUTO",
          allow8h24: false,
          hasCompensationAgreement: false,
          allowSpreadRest: false,
          customHolidays: [],
          removedHolidays: [],
        },
    entries: entriesDb.map((en) => ({
      id: en.id,
      employeeId: en.employeeId,
      date: en.date,
      type: en.type,
      shiftId: en.shiftId,
      customStart: en.customStart,
      customEnd: en.customEnd,
      customBreak: en.customBreak,
    })),
    prevEntries: prevEntriesDb.map((en) => ({
      id: en.id,
      employeeId: en.employeeId,
      date: en.date,
      type: en.type,
      shiftId: en.shiftId,
      customStart: en.customStart,
      customEnd: en.customEnd,
      customBreak: en.customBreak,
    })),
  };

  return (
    <ConnectedDashboard
      user={{
        id: session.user.id,
        name: session.user.name ?? "Usuário",
        email: session.user.email ?? "",
        role: session.user.role ?? "USER",
      }}
      initialCompanies={companies.map(serializeCompany)}
      initialWorkspace={initialWorkspace}
    />
  );
}
