"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ShiftDTO } from "@/types/domain";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Não autenticado");
  }
  return session.user.id;
}

const shiftSchema = z.object({
  id: z.string().optional(),
  companyId: z.string().min(1),
  code: z.string().trim().min(1, "Informe a sigla").max(6),
  name: z.string().trim().min(1, "Informe o nome do turno").max(100),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Horário inicial inválido"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Horário final inválido"),
  breakMinutes: z.number().int().min(0).max(480),
});

export async function upsertShift(
  input: z.input<typeof shiftSchema>
): Promise<ShiftDTO> {
  const userId = await requireUserId();
  const data = shiftSchema.parse(input);

  const company = await prisma.company.findFirst({
    where: { id: data.companyId, userId },
  });
  if (!company) {
    throw new Error("Empresa não encontrada ou sem permissão.");
  }

  let saved;
  if (data.id) {
    const existing = await prisma.shift.findFirst({
      where: { id: data.id, companyId: company.id },
    });
    if (!existing) {
      throw new Error("Turno não encontrado.");
    }
    saved = await prisma.shift.update({
      where: { id: existing.id },
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        breakMinutes: data.breakMinutes,
      },
    });
  } else {
    saved = await prisma.shift.create({
      data: {
        companyId: company.id,
        code: data.code.toUpperCase(),
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        breakMinutes: data.breakMinutes,
      },
    });
  }

  revalidatePath("/");
  return {
    id: saved.id,
    companyId: saved.companyId,
    code: saved.code,
    name: saved.name,
    startTime: saved.startTime,
    endTime: saved.endTime,
    breakMinutes: saved.breakMinutes,
  };
}

export async function deleteShift(shiftId: string): Promise<void> {
  const userId = await requireUserId();
  const existing = await prisma.shift.findFirst({
    where: { id: shiftId, company: { userId } },
  });
  if (!existing) {
    throw new Error("Turno não encontrado ou sem permissão.");
  }

  await prisma.shift.delete({ where: { id: existing.id } });
  revalidatePath("/");
}
