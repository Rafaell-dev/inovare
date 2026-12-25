import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import { LOCK_MINUTES, MAX_FAILED_LOGINS } from "@/lib/user-status";
import { isPasswordExpired } from "@/lib/password-policy";

const DUMMY_PASSWORD_HASH =
  "$2a$12$C6UzMDM.H6dfI/f/IKxGhuX.rR4.4S0.1K9vB7xJ9Z4V7.lV6G2yK";

/** Intervalo mínimo entre atualizações de `lastSeenAt` (evita write a cada request). */
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

type AccessCode =
  | "pending"
  | "suspended"
  | "rejected"
  | "expired"
  | "locked"
  | "admin_only";

/** Erro com `code` exposto ao cliente em `signIn(...).code`. Só é lançado após senha válida (ou conta travada). */
class AccessDeniedSignin extends CredentialsSignin {
  constructor(code: AccessCode) {
    super();
    this.code = code;
  }
}

function getIp(request: Request | undefined): string | null {
  if (!request) return null;
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    null
  );
}

async function recordAttempt(data: {
  email: string;
  userId?: string | null;
  success: boolean;
  reason?: string;
  ip: string | null;
}) {
  try {
    await prisma.loginAttempt.create({
      data: {
        email: data.email,
        userId: data.userId ?? null,
        success: data.success,
        reason: data.reason ?? null,
        ip: data.ip,
      },
    });
  } catch {
    // não bloqueia login por falha de log
  }
}

async function authenticateCredentials(
  credentials: Partial<Record<"email" | "password", unknown>>,
  request: Request | undefined,
  options: { requireAdmin: boolean }
) {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) return null;

  const ip = getIp(request);
  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await bcrypt.compare(parsed.data.password, DUMMY_PASSWORD_HASH);
    await recordAttempt({ email, success: false, reason: "UNKNOWN_EMAIL", ip });
    return null;
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    await recordAttempt({ email, userId: user.id, success: false, reason: "LOCKED", ip });
    throw new AccessDeniedSignin("locked");
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    const failed = user.failedLoginCount + 1;
    const shouldLock = failed >= MAX_FAILED_LOGINS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: shouldLock ? 0 : failed,
        lockedUntil: shouldLock
          ? new Date(now.getTime() + LOCK_MINUTES * 60 * 1000)
          : user.lockedUntil,
      },
    });
    await recordAttempt({ email, userId: user.id, success: false, reason: "BAD_PASSWORD", ip });
    return null;
  }

  // Senha correta: a partir daqui é seguro informar o motivo do bloqueio
  let status = user.status;
  if (status === "ACTIVE" && user.accessExpiresAt && user.accessExpiresAt <= now) {
    status = "EXPIRED";
    await prisma.user.update({ where: { id: user.id }, data: { status } });
    await prisma.auditLog.create({
      data: {
        targetId: user.id,
        action: "USER_EXPIRED",
        details: { accessExpiresAt: user.accessExpiresAt.toISOString() },
        ip,
      },
    });
  }

  if (status !== "ACTIVE") {
    await recordAttempt({ email, userId: user.id, success: false, reason: status, ip });
    throw new AccessDeniedSignin(status.toLowerCase() as AccessCode);
  }

  if (options.requireAdmin && user.role !== "ADMIN") {
    await recordAttempt({ email, userId: user.id, success: false, reason: "ADMIN_ONLY", ip });
    throw new AccessDeniedSignin("admin_only");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: now,
      lastSeenAt: now,
    },
  });
  await recordAttempt({ email, userId: user.id, success: true, ip });

  const expired = isPasswordExpired(user, now);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    passwordExpired: expired,
    mustChangePassword: user.mustChangePassword || expired,
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    /**
     * Revalida o usuário no banco a cada `auth()` executado no Node runtime
     * (Server Components, Server Actions, API Routes). Retornar `null` invalida a sessão.
     * O middleware (edge) usa `authConfig` puro e não passa por aqui.
     */
    async jwt(params) {
      const token = authConfig.callbacks.jwt(params);
      const { user } = params;

      if (user) {
        token.sv = user.sessionVersion ?? 0;
        token.mustChangePassword = user.mustChangePassword ?? false;
        token.passwordExpired = user.passwordExpired ?? false;
        return token;
      }

      const userId = typeof token.id === "string" ? token.id : null;
      if (!userId) return null;

      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          status: true,
          role: true,
          name: true,
          sessionVersion: true,
          accessExpiresAt: true,
          lastSeenAt: true,
          mustChangePassword: true,
          passwordChangedAt: true,
          passwordExpiresAt: true,
        },
      });

      if (!dbUser) return null;
      if (dbUser.status !== "ACTIVE") return null;
      if (dbUser.sessionVersion !== (token.sv ?? 0)) return null;

      const now = new Date();
      if (dbUser.accessExpiresAt && dbUser.accessExpiresAt <= now) {
        await prisma.user
          .update({ where: { id: userId }, data: { status: "EXPIRED" } })
          .catch(() => undefined);
        await prisma.auditLog
          .create({
            data: {
              targetId: userId,
              action: "USER_EXPIRED",
              details: { accessExpiresAt: dbUser.accessExpiresAt.toISOString() },
            },
          })
          .catch(() => undefined);
        return null;
      }

      const expired = isPasswordExpired(dbUser, now);
      token.role = dbUser.role;
      token.name = dbUser.name;
      token.passwordExpired = expired;
      token.mustChangePassword = dbUser.mustChangePassword || expired;

      if (
        !dbUser.lastSeenAt ||
        now.getTime() - dbUser.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS
      ) {
        void prisma.user
          .update({ where: { id: userId }, data: { lastSeenAt: now } })
          .catch(() => undefined);
      }

      return token;
    },
  },
  providers: [
    Credentials({
      id: "credentials",
      name: "Credenciais",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      authorize(credentials, request) {
        return authenticateCredentials(credentials, request, {
          requireAdmin: false,
        });
      },
    }),
    Credentials({
      id: "admin-credentials",
      name: "Acesso Administrativo",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      authorize(credentials, request) {
        return authenticateCredentials(credentials, request, {
          requireAdmin: true,
        });
      },
    }),
  ],
});
