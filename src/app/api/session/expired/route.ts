import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "@/lib/auth";
import { resolvePublicOrigin } from "@/lib/auth.config";

/**
 * Encerra o cookie de sessão quando o servidor detecta que ela não é mais válida
 * (usuário suspenso/expirado, sessões revogadas pelo admin, etc.).
 * Necessário porque o middleware (edge) ainda enxerga o JWT como válido e,
 * sem limpar o cookie, /login redirecionaria de volta para / em loop.
 */
export async function GET(request: NextRequest) {
  await signOut({ redirect: false });
  const origin = resolvePublicOrigin(request);
  return NextResponse.redirect(new URL("/login?sessao=encerrada", origin), {
    headers: { "Cache-Control": "no-store" },
  });
}
