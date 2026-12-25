import Link from "next/link";
import type { Prisma, UserStatus } from "@prisma/client";
import { Search, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { USER_STATUS_BADGE, USER_STATUS_LABELS } from "@/lib/user-status";
import { formatDate, formatRelative, daysUntil } from "@/components/admin/format";
import { PendingQuickActions } from "@/components/admin/pending-quick-actions";
import { CreateUserDialog } from "@/components/admin/create-user-dialog";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;
const STATUSES = Object.keys(USER_STATUS_LABELS) as UserStatus[];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = str(sp.q).slice(0, 120);
  const statusParam = str(sp.status);
  const status = STATUSES.includes(statusParam as UserStatus) ? (statusParam as UserStatus) : undefined;
  const role = str(sp.role) === "ADMIN" ? "ADMIN" : str(sp.role) === "USER" ? "USER" : undefined;
  const filter = str(sp.filter); // inactive | expiring | locked
  const sort = str(sp.sort) || "recent";
  const page = Math.max(1, Number.parseInt(str(sp.page) || "1", 10) || 1);

  const now = new Date();
  const and: Prisma.UserWhereInput[] = [];
  if (status) and.push({ status });
  if (role) and.push({ role });
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { organizationName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ],
    });
  }
  if (filter === "inactive") {
    and.push({
      status: "ACTIVE",
      OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: new Date(now.getTime() - 30 * 86400000) } }],
    });
  }
  if (filter === "expiring") {
    and.push({
      status: "ACTIVE",
      accessExpiresAt: { gte: now, lte: new Date(now.getTime() + 15 * 86400000) },
    });
  }
  if (filter === "locked") and.push({ lockedUntil: { gt: now } });
  const where: Prisma.UserWhereInput = and.length ? { AND: and } : {};

  const orderBy: Prisma.UserOrderByWithRelationInput =
    sort === "name"
      ? { name: "asc" }
      : sort === "lastSeen"
        ? { lastSeenAt: { sort: "desc", nulls: "last" } }
        : sort === "oldest"
          ? { createdAt: "asc" }
          : { createdAt: "desc" };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        organizationName: true,
        phone: true,
        createdAt: true,
        lastSeenAt: true,
        accessExpiresAt: true,
        lockedUntil: true,
        _count: { select: { companies: true } },
      },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function buildHref(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const base: Record<string, string | undefined> = {
      q: q || undefined,
      status,
      role,
      filter: filter || undefined,
      sort: sort !== "recent" ? sort : undefined,
      page: undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) if (v) params.set(k, v);
    const s = params.toString();
    return `/gestao-interna-9k4m/usuarios${s ? `?${s}` : ""}`;
  }

  const chips: { label: string; href: string; active: boolean }[] = [
    { label: "Todos", href: buildHref({ status: undefined, filter: undefined }), active: !status && !filter },
    ...STATUSES.map((s) => ({
      label: USER_STATUS_LABELS[s],
      href: buildHref({ status: s, filter: undefined }),
      active: status === s && !filter,
    })),
    { label: "Inativos +30 dias", href: buildHref({ status: undefined, filter: "inactive" }), active: filter === "inactive" },
    { label: "Vencendo (15 dias)", href: buildHref({ status: undefined, filter: "expiring" }), active: filter === "expiring" },
    { label: "Login bloqueado", href: buildHref({ status: undefined, filter: "locked" }), active: filter === "locked" },
  ];

  return (
    <>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">Usuários</h1>
          <p className="text-sm text-muted-foreground">{total} usuário(s) encontrado(s)</p>
        </div>
        <CreateUserDialog />
      </header>

      <Card>
        <CardContent className="space-y-3 p-4">
          <form className="flex flex-col gap-2 sm:flex-row" action="/gestao-interna-9k4m/usuarios">
            {status && <input type="hidden" name="status" value={status} />}
            {filter && <input type="hidden" name="filter" value={filter} />}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail, empresa ou telefone" className="pl-9" />
            </div>
            <select
              name="role"
              defaultValue={role ?? ""}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              aria-label="Papel"
            >
              <option value="">Todos os papéis</option>
              <option value="USER">Usuário</option>
              <option value="ADMIN">Administrador</option>
            </select>
            <select
              name="sort"
              defaultValue={sort}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              aria-label="Ordenação"
            >
              <option value="recent">Mais recentes</option>
              <option value="oldest">Mais antigos</option>
              <option value="name">Nome (A–Z)</option>
              <option value="lastSeen">Último acesso</option>
            </select>
            <Button type="submit">Filtrar</Button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  c.active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-primary"
                )}
              >
                {c.label}
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Usuário</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Cadastro</th>
                <th className="px-4 py-3 font-semibold">Último acesso</th>
                <th className="px-4 py-3 font-semibold">Validade</th>
                <th className="px-4 py-3 font-semibold text-center">Empresas</th>
                <th className="px-4 py-3 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Nenhum usuário encontrado com esses filtros.
                  </td>
                </tr>
              )}
              {users.map((u) => {
                const left = daysUntil(u.accessExpiresAt);
                const locked = u.lockedUntil && u.lockedUntil > now;
                return (
                  <tr key={u.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={`/gestao-interna-9k4m/usuarios/${u.id}`} className="font-semibold text-inovare-deep hover:underline">
                        {u.name}
                      </Link>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate">{u.email}</span>
                        {u.role === "ADMIN" && <Badge variant="navySoft" className="py-0">Admin</Badge>}
                        {locked && <Lock className="h-3 w-3 text-destructive" aria-label="Login bloqueado" />}
                      </div>
                      {u.organizationName && <div className="text-xs text-muted-foreground">{u.organizationName}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={USER_STATUS_BADGE[u.status]}>{USER_STATUS_LABELS[u.status]}</Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatRelative(u.lastSeenAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {u.accessExpiresAt ? (
                        <span className={cn(left !== null && left <= 7 ? "font-semibold text-destructive" : "text-muted-foreground")}>
                          {formatDate(u.accessExpiresAt)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Sem prazo</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums">{u._count.companies}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {u.status === "PENDING" ? (
                          <PendingQuickActions userId={u.id} userName={u.name} />
                        ) : (
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/gestao-interna-9k4m/usuarios/${u.id}`}>Gerenciar</Link>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              Página {page} de {totalPages}
            </span>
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
          </div>
        )}
      </Card>
    </>
  );
}
