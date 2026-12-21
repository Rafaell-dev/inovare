"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { EmployeeDTO } from "@/types/domain";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Não autenticado");
  }
  return session.user.id;
}

const employeeSchema = z.object({
  id: z.string().optional(),
  companyId: z.string().min(1),
  name: z.string().trim().min(1, "Informe o nome do funcionário").max(160),
  cpf: z.string().trim().max(20).default(""),
  role: z.string().trim().max(120).default(""),
  admissionDate: z.string().trim().max(20).default(""),
  salary: z.number().finite().min(0).default(0),
  customWeeklyHours: z.number().finite().positive().max(44).nullable().optional(),
  defaultShiftId: z.string().nullable().optional(),
  isWoman: z.boolean().default(false),
  regime: z
    .enum([
      "COMUM",
      "ESCALA_12X36",
      "TELEMARKETING",
      "JORNADA_ESPECIAL",
      "FORA_DA_BASE",
    ])
    .default("COMUM"),
});

export async function upsertEmployee(
  input: z.input<typeof employeeSchema>
): Promise<EmployeeDTO> {
  const userId = await requireUserId();
  const data = employeeSchema.parse(input);

  const company = await prisma.company.findFirst({
    where: { id: data.companyId, userId },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  let validShiftId: string | null = null;
  if (data.defaultShiftId) {
    const shift = await prisma.shift.findFirst({
      where: { id: data.defaultShiftId, companyId: company.id },
    });
    if (shift) validShiftId = shift.id;
  }

  let saved;
  if (data.id) {
    const existing = await prisma.employee.findFirst({
      where: { id: data.id, companyId: company.id },
    });
    if (!existing) {
      throw new Error("Funcionário não encontrado.");
    }
    saved = await prisma.employee.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        cpf: data.cpf,
        role: data.role,
        admissionDate: data.admissionDate,
        salary: data.salary,
        customWeeklyHours: data.customWeeklyHours ?? null,
        defaultShiftId: validShiftId,
        isWoman: data.isWoman,
        regime: data.regime,
      },
    });
  } else {
    saved = await prisma.employee.create({
      data: {
        companyId: company.id,
        name: data.name,
        cpf: data.cpf,
        role: data.role,
        admissionDate: data.admissionDate,
        salary: data.salary,
        customWeeklyHours: data.customWeeklyHours ?? null,
        defaultShiftId: validShiftId,
        isWoman: data.isWoman,
        regime: data.regime,
      },
    });
  }

  revalidatePath("/");
  return {
    id: saved.id,
    companyId: saved.companyId,
    name: saved.name,
    cpf: saved.cpf,
    role: saved.role,
    admissionDate: saved.admissionDate,
    salary: saved.salary,
    customWeeklyHours: saved.customWeeklyHours,
    defaultShiftId: saved.defaultShiftId,
    isWoman: saved.isWoman,
    regime: saved.regime,
  };
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  const userId = await requireUserId();
  const existing = await prisma.employee.findFirst({
    where: { id: employeeId, company: { userId } },
  });
  if (!existing) {
    throw new Error("Funcionário não encontrado ou sem permissão.");
  }

  await prisma.employee.delete({ where: { id: existing.id } });
  revalidatePath("/");
}
