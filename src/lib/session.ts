import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/**
 * Helpers centrais de sessÃ£o (Node runtime).
 *
 * O callback `jwt` em `src/lib/auth.ts` revalida o usuÃ¡rio no banco a cada `auth()`:
 * status ACTIVE, validade do acesso e `sessionVersion`. Se algo nÃ£o confere, a sessÃ£o
 * volta `null` â€” por isso basta checar a presenÃ§a de `session.user.id` aqui.
 */

export class AuthError extends Error {
  constructor(message = "NÃ£o autenticado") {
    super(message);
    this.name = "AuthError";
  }
}

/** Para Server Actions e API Routes: lanÃ§a erro se nÃ£o houver usuÃ¡rio ativo. */
export async function requireActiveUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new AuthError();
  }
  return session.user.id;
}

/** Para Server Actions administrativas. */
export async function requireAdmin(): Promise<{ id: string; name: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new AuthError();
  }
  if (session.user.role !== "ADMIN") {
    throw new AuthError("Acesso restrito a administradores");
  }
  return { id: session.user.id, name: session.user.name ?? "Administrador" };
}

/** Para pÃ¡ginas (Server Components) do painel administrativo. */
export async function requireAdminPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/api/session/expired?to=admin");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/");
  }
  return session.user;
}
