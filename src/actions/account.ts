"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireActiveUserId } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual").max(72),
    newPassword: z
      .string()
      .min(8, "A nova senha deve ter pelo menos 8 caracteres")
      .max(72, "A nova senha deve ter no máximo 72 caracteres"),
  })
  .strict();

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function changeOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult> {
  const userId = await requireActiveUserId();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, passwordHash: true },
  });
  if (!user) return { ok: false, error: "Usuário não encontrado" };

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) return { ok: false, error: "Senha atual incorreta" };

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return { ok: false, error: "A nova senha deve ser diferente da atual" };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await bcrypt.hash(parsed.data.newPassword, 12),
      mustChangePassword: false,
    },
  });

  await logAudit({
    actor: { id: user.id, name: user.name },
    targetId: user.id,
    action: "USER_PASSWORD_CHANGED",
  });

  return { ok: true };
}
