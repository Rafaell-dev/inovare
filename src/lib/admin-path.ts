/**
 * Caminho base da área administrativa (rota não-óbvia).
 * Centralizado aqui para manter middleware, actions, páginas e links sincronizados.
 */
export const ADMIN_BASE_PATH = "/gestao-interna-9k4m";
export const ADMIN_LOGIN_PATH = `${ADMIN_BASE_PATH}/entrar`;

export function adminPath(sub = ""): string {
  if (!sub) return ADMIN_BASE_PATH;
  return `${ADMIN_BASE_PATH}${sub.startsWith("/") ? sub : `/${sub}`}`;
}
