import type { NextAuthConfig } from "next-auth";
import { ADMIN_BASE_PATH, ADMIN_LOGIN_PATH } from "@/lib/admin-path";

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "[::1]"
  );
}

/**
 * Resolve a origem pública real da requisição atrás de proxy reverso (Nginx/Caddy/Traefik).
 * Evita redirecionamentos para http://localhost:3000 em produção.
 */
export function resolvePublicOrigin(request: Request & { nextUrl: URL }): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const hostHeader = request.headers.get("host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || hostHeader || request.nextUrl.host;
  const requestHostname = requestHost.split(":")[0] ?? "";

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  const envUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      // Ignora env com localhost quando a requisição chegou por domínio público real
      if (!isLocalHostname(parsed.hostname) || isLocalHostname(requestHostname)) {
        return parsed.origin;
      }
    } catch {
      // ignora URL inválida e usa cabeçalhos da requisição
    }
  }

  const proto =
    forwardedProto ||
    (isLocalHostname(requestHostname)
      ? request.nextUrl.protocol.replace(":", "")
      : "https");

  return `${proto}://${requestHost}`;
}

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  trustHost: true,
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname, search } = request.nextUrl;

      const isAdminArea = pathname.startsWith(ADMIN_BASE_PATH);
      const isAdminLogin = pathname === ADMIN_LOGIN_PATH;

      const isPublicRoute =
        pathname.startsWith("/login") ||
        pathname.startsWith("/cadastro") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/session/expired") ||
        pathname.startsWith("/api/health") ||
        isAdminLogin;

      const publicOrigin = resolvePublicOrigin(request);

      if (isPublicRoute) {
        if (isLoggedIn && (pathname === "/login" || pathname === "/cadastro")) {
          return Response.redirect(new URL("/", publicOrigin));
        }
        if (isLoggedIn && isAdminLogin && auth?.user?.role === "ADMIN") {
          return Response.redirect(new URL(ADMIN_BASE_PATH, publicOrigin));
        }
        return true;
      }

      if (!isLoggedIn) {
        if (pathname.startsWith("/api/")) {
          return Response.json({ error: "Não autenticado" }, { status: 401 });
        }
        const loginPath = isAdminArea ? ADMIN_LOGIN_PATH : "/login";
        const loginUrl = new URL(loginPath, publicOrigin);
        const callbackPath = `${pathname}${search}`;
        if (callbackPath && callbackPath !== loginPath) {
          loginUrl.searchParams.set("callbackUrl", callbackPath);
        }
        return Response.redirect(loginUrl);
      }

      // Primeira barreira (edge) da área administrativa. A checagem definitiva
      // é feita no servidor com o papel revalidado no banco (src/lib/session.ts).
      if (isAdminArea && !isAdminLogin && auth?.user?.role !== "ADMIN") {
        return Response.redirect(new URL("/", publicOrigin));
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user.role as "ADMIN" | "USER") ?? "USER";
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        session.user.role = (token.role as "ADMIN" | "USER") ?? "USER";
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
        session.user.passwordExpired = Boolean(token.passwordExpired);
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
