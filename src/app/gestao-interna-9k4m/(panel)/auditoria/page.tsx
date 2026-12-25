import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, ScrollText, Search, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminPage } from "@/lib/session";
import { AUDIT_ACTION_LABELS, type AuditAction } from "@/lib/audit";
import { LOGIN_REASON_LABELS } from "@/lib/user-status";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/components/admin/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 30;
const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

function getDetailEmail(details: Prisma.JsonValue | null): string | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const email = (details as Record<string, unknown>).email;
  return typeof email === "string" ? email : null;
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const tab = str(sp.tab) === "logins" ? "logins" : "audit";
  const q = str(sp.q).slice(0, 120);
  const actionParam = str(sp.action);
  const action = AUDIT_ACTIONS.includes(actionParam as AuditAction)
    ? (actionParam as AuditAction)
    : undefined;
  const result =
    str(sp.result) === "success" ? "success" : str(sp.result) === "fail" ? "fail" : undefined;
  const page = Math.max(1, Number.parseInt(str(sp.page) || "1", 10) || 1);

  function buildHref(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const base: Record<string, string | undefined> = {
      tab: tab === "logins" ? "logins" : undefined,
      q: q || undefined,
      action: tab === "audit" ? action : undefined,
      result: tab === "logins" ? result : undefined,
      page: undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) if (v) params.set(k, v);
    const s = params.toString();
    return `/gestao-interna-9k4m/auditoria${s ? `?${s}` : ""}`;
  }

  let total = 0;
  let auditRows: Array<{
    id: string;
    actorName: string | null;
    targetId: string | null;
    action: string;
    details: Prisma.JsonValue;
    ip: string | null;
    createdAt: Date;
  }> = [];
  let targetMap = new Map<string, { id: string; name: string; email: string }>();
  let loginRows: Array<{
    id: string;
    email: string;
    userId: string | null;
    success: boolean;
    reason: string | null;
    ip: string | null;
    createdAt: Date;
  }> = [];

  if (tab === "audit") {
    const and: Prisma.AuditLogWhereInput[] = [];
    if (action) and.push({ action });
    if (q) {
      and.push({
        OR: [
          { actorName: { contains: q, mode: "insensitive" } },
          { ip: { contains: q } },
        ],
      });
    }
    const where: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {};
    [total, auditRows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    const targetIds = Array.from(
      new Set(auditRows.map((r) => r.targetId).filter((v): v is string => Boolean(v)))
    );
    if (targetIds.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: targetIds } },
        select: { id: true, name: true, email: true },
      });
      targetMap = new Map(users.map((u) => [u.id, u]));
    }
  } else {
    const and: Prisma.LoginAttemptWhereInput[] = [];
    if (result === "success") and.push({ success: true });
    if (result === "fail") and.push({ success: false });
    if (q) {
      and.push({
        OR: [{ email: { contains: q, mode: "insensitive" } }, { ip: { contains: q } }],
      });
    }
    const where: Prisma.LoginAttemptWhereInput = and.length ? { AND: and } : {};
    [total, loginRows] = await Promise.all([
      prisma.loginAttempt.count({ where }),
      prisma.loginAttempt.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">Auditoria</h1>
        <p className="text-sm text-muted-foreground">
          Histórico de ações administrativas e tentativas de autenticação.
        </p>
      </header>

      <div className="flex gap-2 border-b border-border">
        <Link
          href="/gestao-interna-9k4m/auditoria"
          className={cn(
            "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
            tab === "audit"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <ScrollText className="h-4 w-4" />
          Ações administrativas
        </Link>
        <Link
          href="/gestao-interna-9k4m/auditoria?tab=logins"
          className={cn(
            "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
            tab === "logins"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <ShieldAlert className="h-4 w-4" />
          Tentativas de login
        </Link>
      </div>

      <Card>
        <CardContent className="p-4">
          <form className="flex flex-col gap-2 sm:flex-row" action="/gestao-interna-9k4m/auditoria">
            {tab === "logins" && <input type="hidden" name="tab" value="logins" />}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder={
                  tab === "audit" ? "Buscar por responsável ou IP" : "Buscar por e-mail ou IP"
                }
                className="pl-9"
              />
            </div>

            {tab === "audit" ? (
              <select
                name="action"
                defaultValue={action ?? ""}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                aria-label="Tipo de ação"
              >
                <option value="">Todas as ações</option>
                {AUDIT_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {AUDIT_ACTION_LABELS[a]}
                  </option>
                ))}
              </select>
            ) : (
              <select
                name="result"
                defaultValue={result ?? ""}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                aria-label="Resultado"
              >
                <option value="">Todos os resultados</option>
                <option value="success">Sucesso</option>
                <option value="fail">Falha</option>
              </select>
            )}

            <Button type="submit">Filtrar</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "audit" ? (
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Data/Hora</th>
                  <th className="px-4 py-3 font-semibold">Ação</th>
                  <th className="px-4 py-3 font-semibold">Responsável</th>
                  <th className="px-4 py-3 font-semibold">Alvo</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      Nenhum registro encontrado.
                    </td>
                  </tr>
                )}
                {auditRows.map((row) => {
                  const target = row.targetId ? targetMap.get(row.targetId) : undefined;
                  const deletedEmail = getDetailEmail(row.details);
                  return (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {formatDateTime(row.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-inovare-deep">
                        {AUDIT_ACTION_LABELS[row.action as AuditAction] ?? row.action}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.actorName || "Sistema"}
                      </td>
                      <td className="px-4 py-3">
                        {target ? (
                          <Link
                            href={`/gestao-interna-9k4m/usuarios/${target.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {target.name}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({target.email})
                            </span>
                          </Link>
                        ) : deletedEmail ? (
                          <span className="text-muted-foreground">{deletedEmail} (excluído)</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {row.ip || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Data/Hora</th>
                  <th className="px-4 py-3 font-semibold">E-mail</th>
                  <th className="px-4 py-3 font-semibold">Resultado</th>
                  <th className="px-4 py-3 font-semibold">Motivo</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loginRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      Nenhuma tentativa de login registrada.
                    </td>
                  </tr>
                )}
                {loginRows.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {formatDateTime(row.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {row.userId ? (
                        <Link
                          href={`/gestao-interna-9k4m/usuarios/${row.userId}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {row.email}
                        </Link>
                      ) : (
                        <span className="text-foreground">{row.email}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={row.success ? "success" : "destructive"}>
                        {row.success ? "Sucesso" : "Falha"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.success
                        ? "—"
                        : row.reason
                          ? (LOGIN_REASON_LABELS[row.reason] ?? row.reason)
                          : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {row.ip || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            {total} registro(s) · Página {page} de {totalPages}
          </span>
          {totalPages > 1 && (
            <div className="flex gap-2">
              {page <= 1 ? (
                <Button size="sm" variant="outline" disabled>
                  <ChevronLeft className="h-4 w-4" /> Anterior
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link href={buildHref({ page: String(page - 1) })}>
                    <ChevronLeft className="h-4 w-4" /> Anterior
                  </Link>
                </Button>
              )}
              {page >= totalPages ? (
                <Button size="sm" variant="outline" disabled>
                  Próxima <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link href={buildHref({ page: String(page + 1) })}>
                    Próxima <ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
