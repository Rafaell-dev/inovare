import type { UserStatus } from "@prisma/client";

/** Rótulos/cores compartilhados entre painel admin e tela de login. */
export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  PENDING: "Aguardando aprovação",
  ACTIVE: "Ativo",
  SUSPENDED: "Suspenso",
  REJECTED: "Recusado",
  EXPIRED: "Expirado",
};

export const USER_STATUS_BADGE: Record<
  UserStatus,
  "warning" | "success" | "destructive" | "outline" | "purple"
> = {
  PENDING: "warning",
  ACTIVE: "success",
  SUSPENDED: "destructive",
  REJECTED: "outline",
  EXPIRED: "purple",
};

/** Códigos devolvidos pelo `authorize()` ao cliente via `signIn(...).code`. */
export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  pending:
    "Seu cadastro foi recebido e está aguardando liberação pelo administrador.",
  suspended:
    "Seu acesso está suspenso. Entre em contato com o suporte para regularizar.",
  rejected: "Seu cadastro não foi aprovado. Entre em contato com o suporte.",
  expired:
    "Seu período de acesso expirou. Entre em contato com o suporte para renovar.",
  locked:
    "Muitas tentativas de login sem sucesso. Aguarde 15 minutos e tente novamente.",
  admin_only:
    "Esta área é exclusiva para contas de administrador.",
};

export const LOGIN_REASON_LABELS: Record<string, string> = {
  BAD_PASSWORD: "Senha incorreta",
  UNKNOWN_EMAIL: "E-mail não cadastrado",
  LOCKED: "Conta bloqueada (tentativas)",
  PENDING: "Aguardando aprovação",
  SUSPENDED: "Acesso suspenso",
  REJECTED: "Cadastro recusado",
  EXPIRED: "Acesso expirado",
  ADMIN_ONLY: "Acesso negado (não-admin)",
};

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;
