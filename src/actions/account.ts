"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireActiveUserId } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import {
  computePasswordExpiry,
  PASSWORD_HISTORY_LIMIT,
  validatePasswordStrength,
} from "@/lib/password-policy";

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
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
    };
  }

  const strength = validatePasswordStrength(parsed.data.newPassword);
  if (!strength.ok) {
    return { ok: false, error: strength.error };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      passwordHash: true,
      passwordHistory: {
        orderBy: { createdAt: "desc" },
        take: PASSWORD_HISTORY_LIMIT,
        select: { id: true, passwordHash: true },
      },
    },
  });
  if (!user) return { ok: false, error: "Usuário não encontrado" };

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) return { ok: false, error: "Senha atual incorreta" };

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return { ok: false, error: "A nova senha deve ser diferente da atual" };
  }

  // Impede reutilizar qualquer uma das últimas N senhas
  for (const prev of user.passwordHistory) {
    const reused = await bcrypt.compare(parsed.data.newPassword, prev.passwordHash);
    if (reused) {
      return {
        ok: false,
        error: `Por segurança, não reutilize nenhuma das suas últimas ${PASSWORD_HISTORY_LIMIT} senhas.`,
      };
    }
  }

  const now = new Date();
  const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
  const expiresAt = computePasswordExpiry(now);

  await prisma.$transaction(async (tx) => {
    await tx.passwordHistory.create({
      data: {
        userId: user.id,
        passwordHash: user.passwordHash,
      },
    });

    // Mantém apenas as PASSWORD_HISTORY_LIMIT entradas mais recentes
    const allHistory = await tx.passwordHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (allHistory.length > PASSWORD_HISTORY_LIMIT) {
      const toDelete = allHistory
        .slice(PASSWORD_HISTORY_LIMIT)
        .map((h) => h.id);
      await tx.passwordHistory.deleteMany({
        where: { id: { in: toDelete } },
      });
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: now,
        passwordExpiresAt: expiresAt,
      },
    });
  });

  await logAudit({
    actor: { id: user.id, name: user.name },
    targetId: user.id,
    action: "USER_PASSWORD_CHANGED",
    details: { passwordExpiresAt: expiresAt?.toISOString() ?? null },
  });

  return { ok: true };
}
