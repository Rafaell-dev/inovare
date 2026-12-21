"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { companyBackupSchema, logoDataUrlSchema } from "@/lib/backup-schema";
import type { CompanyBackupJSON, CompanyDTO } from "@/types/domain";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Não autenticado");
  }
  return session.user.id;
}

const companyInputSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da empresa").max(200),
  cnpj: z.string().trim().max(30).default(""),
  address: z.string().trim().max(300).default(""),
  cityState: z.string().trim().max(120).default("Garanhuns/PE"),
  representativeName: z.string().trim().max(150).default(""),
  representativeRole: z.string().trim().max(120).default(""),
  activityType: z.enum(["GERAL", "COMERCIO"]).default("GERAL"),
  logoDataUrl: logoDataUrlSchema,
});

const calcSettingsSchema = z.object({
  companyId: z.string().min(1),
  extraHourPct: z.number().finite().min(0).max(300),
  nightExtraPct: z.number().finite().min(0).max(200),
  nightMode: z.enum(["URBANO", "RURAL_LAVOURA", "RURAL_PECUARIA"]),
});

function toCompanyDTO(c: {
  id: string;
  userId: string;
  name: string;
  cnpj: string;
  address: string;
  cityState: string;
  representativeName: string;
  representativeRole: string;
  activityType: "GERAL" | "COMERCIO";
  extraHourPct: number;
  nightExtraPct: number;
  nightMode: "URBANO" | "RURAL_LAVOURA" | "RURAL_PECUARIA";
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

export async function createCompany(
  input: z.input<typeof companyInputSchema>
): Promise<CompanyDTO> {
  const userId = await requireUserId();
  const data = companyInputSchema.parse(input);

  const created = await prisma.company.create({
    data: {
      userId,
      name: data.name,
      cnpj: data.cnpj,
      address: data.address,
      cityState: data.cityState,
      representativeName: data.representativeName,
      representativeRole: data.representativeRole,
      activityType: data.activityType,
      logoDataUrl: data.logoDataUrl ?? null,
      shifts: {
        create: [
          { code: "M", name: "Comercial", startTime: "08:00", endTime: "17:00", breakMinutes: 60 },
          { code: "T", name: "Tarde", startTime: "13:00", endTime: "21:24", breakMinutes: 60 },
          { code: "N", name: "Noite", startTime: "22:00", endTime: "05:00", breakMinutes: 60 },
          { code: "P", name: "Plantão 12h", startTime: "07:00", endTime: "19:00", breakMinutes: 60 },
        ],
      },
    },
  });

  revalidatePath("/");
  return toCompanyDTO(created);
}

const companyUpdateSchema = companyInputSchema.partial();

export async function updateCompany(
  companyId: string,
  input: z.input<typeof companyUpdateSchema>
): Promise<CompanyDTO> {
  const userId = await requireUserId();
  const data = companyUpdateSchema.parse(input);

  const existing = await prisma.company.findFirst({
    where: { id: companyId, userId },
  });
  if (!existing) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const updated = await prisma.company.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.cnpj !== undefined ? { cnpj: data.cnpj } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.cityState !== undefined ? { cityState: data.cityState } : {}),
      ...(data.representativeName !== undefined
        ? { representativeName: data.representativeName }
        : {}),
      ...(data.representativeRole !== undefined
        ? { representativeRole: data.representativeRole }
        : {}),
      ...(data.activityType !== undefined
        ? { activityType: data.activityType }
        : {}),
      ...(data.logoDataUrl !== undefined
        ? { logoDataUrl: data.logoDataUrl }
        : {}),
    },
  });

  revalidatePath("/");
  return toCompanyDTO(updated);
}

export async function deleteCompany(companyId: string): Promise<void> {
  const userId = await requireUserId();
  const existing = await prisma.company.findFirst({
    where: { id: companyId, userId },
  });
  if (!existing) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  await prisma.company.delete({ where: { id: existing.id } });
  revalidatePath("/");
}

export async function updateCompanyCalcSettings(
  input: z.input<typeof calcSettingsSchema>
): Promise<CompanyDTO> {
  const userId = await requireUserId();
  const data = calcSettingsSchema.parse(input);

  const existing = await prisma.company.findFirst({
    where: { id: data.companyId, userId },
  });
  if (!existing) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  const updated = await prisma.company.update({
    where: { id: existing.id },
    data: {
      extraHourPct: data.extraHourPct,
      nightExtraPct: data.nightExtraPct,
      nightMode: data.nightMode,
    },
  });

  revalidatePath("/");
  return toCompanyDTO(updated);
}

export async function exportCompanyBackup(
  companyId: string
): Promise<CompanyBackupJSON> {
  const userId = await requireUserId();
  const company = await prisma.company.findFirst({
    where: { id: companyId, userId },
    include: {
      shifts: { orderBy: { createdAt: "asc" } },
      employees: {
        orderBy: { createdAt: "asc" },
        include: { scheduleEntries: { orderBy: { date: "asc" } } },
      },
      monthConfigs: { orderBy: { yearMonth: "asc" } },
    },
  });

  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    company: {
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
    },
    shifts: company.shifts.map((s) => ({
      legacyKey: s.id,
      code: s.code,
      name: s.name,
      startTime: s.startTime,
      endTime: s.endTime,
      breakMinutes: s.breakMinutes,
    })),
    employees: company.employees.map((e) => ({
      legacyKey: e.id,
      name: e.name,
      cpf: e.cpf,
      role: e.role,
      admissionDate: e.admissionDate,
      salary: e.salary,
      customWeeklyHours: e.customWeeklyHours,
      defaultShiftLegacyKey: e.defaultShiftId,
      isWoman: e.isWoman,
      regime: e.regime,
    })),
    monthConfigs: company.monthConfigs.map((mc) => ({
      yearMonth: mc.yearMonth,
      ruleMode: mc.ruleMode,
      allow8h24: mc.allow8h24,
      hasCompensationAgreement: mc.hasCompensationAgreement,
      allowSpreadRest: mc.allowSpreadRest,
      customHolidays: mc.customHolidays,
      removedHolidays: mc.removedHolidays,
    })),
    entries: company.employees.flatMap((e) =>
      e.scheduleEntries.map((en) => ({
        employeeLegacyKey: e.id,
        date: en.date,
        type: en.type,
        shiftLegacyKey: en.shiftId,
        customStart: en.customStart,
        customEnd: en.customEnd,
        customBreak: en.customBreak,
      }))
    ),
  };
}

export async function importCompanyBackup(
  rawBackup: unknown,
  replaceCompanyId?: string | null
): Promise<CompanyDTO> {
  const userId = await requireUserId();
  const backup = companyBackupSchema.parse(rawBackup);

  const result = await prisma.$transaction(async (tx) => {
    let targetCompanyId: string;

    if (replaceCompanyId) {
      const existing = await tx.company.findFirst({
        where: { id: replaceCompanyId, userId },
      });
      if (!existing) {
        throw new Error("Empresa alvo não encontrada ou sem permissão.");
      }

      await tx.scheduleEntry.deleteMany({
        where: { employee: { companyId: existing.id } },
      });
      await tx.employee.deleteMany({ where: { companyId: existing.id } });
      await tx.shift.deleteMany({ where: { companyId: existing.id } });
      await tx.monthConfig.deleteMany({ where: { companyId: existing.id } });

      const updated = await tx.company.update({
        where: { id: existing.id },
        data: {
          name: backup.company.name,
          cnpj: backup.company.cnpj,
          address: backup.company.address,
          cityState: backup.company.cityState,
          representativeName: backup.company.representativeName,
          representativeRole: backup.company.representativeRole,
          activityType: backup.company.activityType,
          extraHourPct: backup.company.extraHourPct,
          nightExtraPct: backup.company.nightExtraPct,
          nightMode: backup.company.nightMode,
          logoDataUrl: backup.company.logoDataUrl ?? null,
        },
      });
      targetCompanyId = updated.id;
    } else {
      const created = await tx.company.create({
        data: {
          userId,
          name: backup.company.name,
          cnpj: backup.company.cnpj,
          address: backup.company.address,
          cityState: backup.company.cityState,
          representativeName: backup.company.representativeName,
          representativeRole: backup.company.representativeRole,
          activityType: backup.company.activityType,
          extraHourPct: backup.company.extraHourPct,
          nightExtraPct: backup.company.nightExtraPct,
          nightMode: backup.company.nightMode,
          logoDataUrl: backup.company.logoDataUrl ?? null,
        },
      });
      targetCompanyId = created.id;
    }

    const shiftIdMap = new Map<string, string>();
    for (const s of backup.shifts) {
      const createdShift = await tx.shift.create({
        data: {
          companyId: targetCompanyId,
          code: s.code,
          name: s.name,
          startTime: s.startTime,
          endTime: s.endTime,
          breakMinutes: s.breakMinutes,
        },
      });
      shiftIdMap.set(s.legacyKey, createdShift.id);
    }

    const employeeIdMap = new Map<string, string>();
    for (const e of backup.employees) {
      const createdEmp = await tx.employee.create({
        data: {
          companyId: targetCompanyId,
          name: e.name,
          cpf: e.cpf,
          role: e.role,
          admissionDate: e.admissionDate,
          salary: e.salary,
          customWeeklyHours: e.customWeeklyHours,
          defaultShiftId: e.defaultShiftLegacyKey
            ? shiftIdMap.get(e.defaultShiftLegacyKey) ?? null
            : null,
          isWoman: e.isWoman,
          regime: e.regime,
        },
      });
      employeeIdMap.set(e.legacyKey, createdEmp.id);
    }

    if (backup.monthConfigs.length > 0) {
      await tx.monthConfig.createMany({
        data: backup.monthConfigs.map((mc) => ({
          companyId: targetCompanyId,
          yearMonth: mc.yearMonth,
          ruleMode: mc.ruleMode,
          allow8h24: mc.allow8h24,
          hasCompensationAgreement: mc.hasCompensationAgreement,
          allowSpreadRest: mc.allowSpreadRest,
          customHolidays: mc.customHolidays,
          removedHolidays: mc.removedHolidays,
        })),
      });
    }

    const validEntries = backup.entries
      .map((en) => {
        const employeeId = employeeIdMap.get(en.employeeLegacyKey);
        if (!employeeId) return null;
        return {
          employeeId,
          date: en.date,
          type: en.type,
          shiftId: en.shiftLegacyKey
            ? shiftIdMap.get(en.shiftLegacyKey) ?? null
            : null,
          customStart: en.customStart,
          customEnd: en.customEnd,
          customBreak: en.customBreak,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (validEntries.length > 0) {
      await tx.scheduleEntry.createMany({
        data: validEntries,
        skipDuplicates: true,
      });
    }

    return tx.company.findUniqueOrThrow({ where: { id: targetCompanyId } });
  });

  revalidatePath("/");
  return toCompanyDTO(result);
}
