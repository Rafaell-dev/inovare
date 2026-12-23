import { headers } from "next/headers";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AuditAction =
  | "USER_SIGNUP"
  | "USER_CREATED"
  | "USER_APPROVED"
  | "USER_REJECTED"
  | "USER_SUSPENDED"
  | "USER_REACTIVATED"
  | "USER_EXPIRED"
  | "USER_ACCESS_EXPIRY_CHANGED"
  | "USER_ROLE_CHANGED"
  | "USER_PROFILE_UPDATED"
  | "USER_NOTES_UPDATED"
  | "USER_PASSWORD_RESET"
  | "USER_PASSWORD_CHANGED"
  | "USER_SESSIONS_REVOKED"
  | "USER_UNLOCKED"
  | "USER_DELETED";

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  USER_SIGNUP: "Cadastro pÃºblico recebido",
  USER_CREATED: "UsuÃ¡rio criado pelo admin",
  USER_APPROVED: "Acesso aprovado",
  USER_REJECTED: "Cadastro recusado",
  USER_SUSPENDED: "Acesso suspenso",
  USER_REACTIVATED: "Acesso reativado",
  USER_EXPIRED: "Acesso expirado",
  USER_ACCESS_EXPIRY_CHANGED: "Validade do acesso alterada",
  USER_ROLE_CHANGED: "Papel alterado",
  USER_PROFILE_UPDATED: "Dados cadastrais alterados",
  USER_NOTES_UPDATED: "AnotaÃ§Ãµes internas alteradas",
  USER_PASSWORD_RESET: "Senha redefinida pelo admin",
  USER_PASSWORD_CHANGED: "Senha alterada pelo usuÃ¡rio",
  USER_SESSIONS_REVOKED: "SessÃµes encerradas",
  USER_UNLOCKED: "Login desbloqueado",
  USER_DELETED: "UsuÃ¡rio excluÃ­do",
};

export async function getRequestIp(): Promise<string | null> {
  try {
    const h = await headers();
    return (
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip")?.trim() ||
      null
    );
  } catch {
    return null;
  }
}

export async function logAudit(params: {
  actor?: { id: string; name: string } | null;
  targetId?: string | null;
  action: AuditAction;
  details?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.id ?? null,
        actorName: params.actor?.name ?? null,
        targetId: params.targetId ?? null,
        action: params.action,
        details: params.details,
        ip: await getRequestIp(),
      },
    });
  } catch (error) {
    // Auditoria nunca deve derrubar a operaÃ§Ã£o principal
    console.error(
      "Falha ao gravar auditoria:",
      error instanceof Error ? error.message : "Erro interno"
    );
  }
}
