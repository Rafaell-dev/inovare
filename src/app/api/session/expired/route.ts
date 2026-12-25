import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "@/lib/auth";
import { resolvePublicOrigin } from "@/lib/auth.config";
import { ADMIN_LOGIN_PATH } from "@/lib/admin-path";

/**
 * Encerra o cookie de sessão quando o servidor detecta que ela não é mais válida
 * (usuário suspenso/expirado, sessões revogadas pelo admin, etc.).
 * Necessário porque o middleware (edge) ainda enxerga o JWT como válido e,
 * sem limpar o cookie, /login (ou o login admin) redirecionaria em loop.
 */
export async function GET(request: NextRequest) {
  await signOut({ redirect: false });
  const origin = resolvePublicOrigin(request);
  const targetPath =
    request.nextUrl.searchParams.get("to") === "admin"
      ? `${ADMIN_LOGIN_PATH}?sessao=encerrada`
      : "/login?sessao=encerrada";

  return NextResponse.redirect(new URL(targetPath, origin), {
    headers: { "Cache-Control": "no-store" },
  });
}
