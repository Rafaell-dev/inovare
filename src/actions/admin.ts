"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { logAudit, type AuditAction } from "@/lib/audit";
import { DEFAULT_COMPANY_CREATE } from "@/lib/default-company";
import { adminPath } from "@/lib/admin-path";
import {
  computePasswordExpiry,
  generateRandomPassword,
} from "@/lib/password-policy";

export type AdminActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };

const idSchema = z.string().min(1).max(128);
const reasonSchema = z.string().trim().max(500);
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .nullable();

/** Validade termina no FIM do dia informado (23:59:59 horário de Brasília). */
function parseExpiry(value: string | null | undefined): Date | null {
  if (!value) return null;
  return new Date(`${value}T23:59:59-03:00`);
}

function generateTempPassword(): string {
  return generateRandomPassword(14);
}

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Dados inválidos" };
  }
  if (error instanceof Error && error.name === "AuthError") {
    return { ok: false, error: error.message };
  }
  console.error(
    "Erro em ação administrativa:",
    error instanceof Error ? error.message : "Erro interno"
  );
  return { ok: false, error: "Erro interno ao executar a ação." };
}

function revalidateUser(userId: string) {
  revalidatePath(adminPath());
  revalidatePath(adminPath("/usuarios"));
  revalidatePath(adminPath(`/usuarios/${userId}`));
}

async function getTarget(userId: string) {
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, status: true, accessExpiresAt: true },
  });
  if (!target) throw Object.assign(new Error("Usuário não encontrado"), { name: "AuthError" });
  return target;
}

async function countActiveAdmins(excludeId?: string) {
  return prisma.user.count({
    where: { role: "ADMIN", status: "ACTIVE", ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
}

/** Atualiza o usuário, registra auditoria e revalida as telas. */
async function applyChange(params: {
  actor: { id: string; name: string };
  userId: string;
  action: AuditAction;
  data: Prisma.UserUpdateInput;
  details?: Prisma.InputJsonValue;
}) {
  await prisma.user.update({ where: { id: params.userId }, data: params.data });
  await logAudit({
    actor: params.actor,
    targetId: params.userId,
    action: params.action,
    details: params.details,
  });
  revalidateUser(params.userId);
}

// ---------------------------------------------------------------------------
// Ciclo de vida do acesso
// ---------------------------------------------------------------------------

export async function approveUser(input: {
  userId: string;
  accessExpiresAt?: string | null;
}): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const expiry = parseExpiry(dateSchema.optional().parse(input.accessExpiresAt));
    const target = await getTarget(userId);
    if (expiry && expiry <= new Date()) {
      return { ok: false, error: "A validade deve ser uma data futura." };
    }

    await applyChange({
      actor,
      userId,
      action: target.status === "PENDING" ? "USER_APPROVED" : "USER_REACTIVATED",
      data: {
        status: "ACTIVE",
        approvedAt: new Date(),
        approvedById: actor.id,
        statusReason: null,
        accessExpiresAt: expiry,
        failedLoginCount: 0,
        lockedUntil: null,
      },
      details: { from: target.status, accessExpiresAt: expiry?.toISOString() ?? null },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function rejectUser(input: { userId: string; reason: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    const target = await getTarget(userId);
    if (target.status !== "PENDING") {
      return { ok: false, error: "Apenas cadastros pendentes podem ser recusados." };
    }
    await applyChange({
      actor,
      userId,
      action: "USER_REJECTED",
      data: { status: "REJECTED", statusReason: reason || null, sessionVersion: { increment: 1 } },
      details: { reason },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function suspendUser(input: { userId: string; reason: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    if (userId === actor.id) {
      return { ok: false, error: "Você não pode suspender a própria conta." };
    }
    const target = await getTarget(userId);
    if (target.role === "ADMIN" && (await countActiveAdmins(userId)) === 0) {
      return { ok: false, error: "Não é possível suspender o último administrador ativo." };
    }
    await applyChange({
      actor,
      userId,
      action: "USER_SUSPENDED",
      data: { status: "SUSPENDED", statusReason: reason || null, sessionVersion: { increment: 1 } },
      details: { from: target.status, reason },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setAccessExpiry(input: {
  userId: string;
  accessExpiresAt: string | null;
}): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const expiry = parseExpiry(dateSchema.parse(input.accessExpiresAt));
    const target = await getTarget(userId);

    const data: Prisma.UserUpdateInput = { accessExpiresAt: expiry };
    // Estender a validade de um acesso expirado o reativa automaticamente
    if (target.status === "EXPIRED" && (!expiry || expiry > new Date())) {
      data.status = "ACTIVE";
      data.statusReason = null;
    }

    await applyChange({
      actor,
      userId,
      action: "USER_ACCESS_EXPIRY_CHANGED",
      data,
      details: {
        from: target.accessExpiresAt?.toISOString() ?? null,
        to: expiry?.toISOString() ?? null,
      },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setUserRole(input: { userId: string; role: UserRole }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const role = z.enum(["ADMIN", "USER"]).parse(input.role);
    if (userId === actor.id) {
      return { ok: false, error: "Você não pode alterar o próprio papel." };
    }
    const target = await getTarget(userId);
    if (target.role === role) return { ok: true };
    if (target.role === "ADMIN" && (await countActiveAdmins(userId)) === 0) {
      return { ok: false, error: "É necessário manter ao menos um administrador ativo." };
    }
    await applyChange({
      actor,
      userId,
      action: "USER_ROLE_CHANGED",
      data: { role, sessionVersion: { increment: 1 } },
      details: { from: target.role, to: role },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------------------
// Segurança
// ---------------------------------------------------------------------------

export async function resetUserPassword(input: {
  userId: string;
}): Promise<AdminActionResult<{ tempPassword: string }>> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const current = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (!current) {
      return { ok: false, error: "Usuário não encontrado" };
    }
    const tempPassword = generateTempPassword();
    const now = new Date();
    const expiresAt = computePasswordExpiry(now);

    await prisma.passwordHistory.create({
      data: {
        userId: current.id,
        passwordHash: current.passwordHash,
      },
    });

    await applyChange({
      actor,
      userId,
      action: "USER_PASSWORD_RESET",
      data: {
        passwordHash: await bcrypt.hash(tempPassword, 12),
        mustChangePassword: true,
        passwordChangedAt: now,
        passwordExpiresAt: expiresAt,
        sessionVersion: { increment: 1 },
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    return { ok: true, data: { tempPassword } };
  } catch (error) {
    return fail(error);
  }
}

export async function revokeUserSessions(input: { userId: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    await getTarget(userId);
    await applyChange({
      actor,
      userId,
      action: "USER_SESSIONS_REVOKED",
      data: { sessionVersion: { increment: 1 } },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function unlockUser(input: { userId: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    await getTarget(userId);
    await applyChange({
      actor,
      userId,
      action: "USER_UNLOCKED",
      data: { failedLoginCount: 0, lockedUntil: null },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------------------
// Dados cadastrais
// ---------------------------------------------------------------------------

const profileSchema = z
  .object({
    userId: idSchema,
    name: z.string().trim().min(2, "Informe o nome").max(120),
    email: z.string().trim().email("E-mail inválido").max(254),
    phone: z.string().trim().max(30),
    organizationName: z.string().trim().max(200),
  })
  .strict();

export async function updateUserProfile(
  input: z.input<typeof profileSchema>
): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const data = profileSchema.parse(input);
    const email = data.email.toLowerCase();
    const target = await getTarget(data.userId);

    if (email !== target.email) {
      const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (exists) return { ok: false, error: "Já existe outro usuário com este e-mail." };
    }

    await applyChange({
      actor,
      userId: data.userId,
      action: "USER_PROFILE_UPDATED",
      data: {
        name: data.name,
        email,
        phone: data.phone || null,
        organizationName: data.organizationName || null,
      },
      details: email !== target.email ? { emailFrom: target.email, emailTo: email } : undefined,
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function updateAdminNotes(input: { userId: string; notes: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    const notes = z.string().trim().max(5000).parse(input.notes);
    await getTarget(userId);
    await applyChange({
      actor,
      userId,
      action: "USER_NOTES_UPDATED",
      data: { adminNotes: notes || null },
    });
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

const createUserSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome").max(120),
    email: z.string().trim().email("E-mail inválido").max(254),
    phone: z.string().trim().max(30).default(""),
    organizationName: z.string().trim().max(200).default(""),
    role: z.enum(["ADMIN", "USER"]).default("USER"),
    accessExpiresAt: dateSchema.optional(),
  })
  .strict();

export async function createUser(
  input: z.input<typeof createUserSchema>
): Promise<AdminActionResult<{ userId: string; tempPassword: string }>> {
  try {
    const actor = await requireAdmin();
    const data = createUserSchema.parse(input);
    const email = data.email.toLowerCase();
    const expiry = parseExpiry(data.accessExpiresAt);

    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) return { ok: false, error: "Já existe um usuário com este e-mail." };

    const tempPassword = generateTempPassword();
    const now = new Date();
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email,
        phone: data.phone || null,
        organizationName: data.organizationName || null,
        role: data.role,
        status: "ACTIVE",
        approvedAt: now,
        approvedById: actor.id,
        accessExpiresAt: expiry,
        mustChangePassword: true,
        passwordChangedAt: now,
        passwordExpiresAt: computePasswordExpiry(now),
        passwordHash: await bcrypt.hash(tempPassword, 12),
        companies: { create: DEFAULT_COMPANY_CREATE },
      },
      select: { id: true },
    });

    await logAudit({
      actor,
      targetId: user.id,
      action: "USER_CREATED",
      details: { role: data.role, accessExpiresAt: expiry?.toISOString() ?? null },
    });
    revalidateUser(user.id);
    return { ok: true, data: { userId: user.id, tempPassword } };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteUser(input: { userId: string; confirmEmail: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = idSchema.parse(input.userId);
    if (userId === actor.id) {
      return { ok: false, error: "Você não pode excluir a própria conta." };
    }
    const target = await getTarget(userId);
    if (input.confirmEmail.trim().toLowerCase() !== target.email) {
      return { ok: false, error: "O e-mail de confirmação não confere." };
    }
    if (target.role === "ADMIN" && (await countActiveAdmins(userId)) === 0) {
      return { ok: false, error: "Não é possível excluir o último administrador ativo." };
    }

    // Exclusão em cascata: empresas, turnos, funcionários e escalas do usuário
    await prisma.user.delete({ where: { id: userId } });
    await logAudit({
      actor,
      targetId: userId,
      action: "USER_DELETED",
      details: { email: target.email, name: target.name },
    });
    revalidatePath(adminPath());
    revalidatePath(adminPath("/usuarios"));
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
