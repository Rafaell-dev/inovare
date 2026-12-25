import Link from "next/link";
import {
  UserCheck,
  UserPlus,
  Users,
  Clock,
  Activity,
  Building2,
  IdCard,
  CalendarClock,
  ArrowRight,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { USER_STATUS_BADGE, USER_STATUS_LABELS } from "@/lib/user-status";
import { formatDate, formatRelative, daysUntil } from "@/components/admin/format";
import { PendingQuickActions } from "@/components/admin/pending-quick-actions";

const DAY = 86400000;

export default async function AdminOverviewPage() {
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * DAY);
  const d30 = new Date(now.getTime() - 30 * DAY);
  const in7 = new Date(now.getTime() + 7 * DAY);

  const [
    byStatus,
    active7,
    active30,
    signups30,
    expiringSoon,
    companies,
    employees,
    pendingUsers,
    failedLogins24h,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.count({ where: { lastSeenAt: { gte: d7 } } }),
    prisma.user.count({ where: { lastSeenAt: { gte: d30 } } }),
    prisma.user.count({ where: { createdAt: { gte: d30 } } }),
    prisma.user.findMany({
      where: { status: "ACTIVE", accessExpiresAt: { gte: now, lte: in7 } },
      orderBy: { accessExpiresAt: "asc" },
      select: { id: true, name: true, email: true, accessExpiresAt: true },
      take: 10,
    }),
    prisma.company.count(),
    prisma.employee.count(),
    prisma.user.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, phone: true, organizationName: true, createdAt: true },
      take: 10,
    }),
    prisma.loginAttempt.count({
      where: { success: false, createdAt: { gte: new Date(now.getTime() - DAY) } },
    }),
  ]);

  const statusCount = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])) as Record<
    string,
    number
  >;
  const totalUsers = byStatus.reduce((acc, s) => acc + s._count._all, 0);

  const kpis = [
    { label: "Aguardando aprovação", value: statusCount.PENDING ?? 0, icon: Clock, tone: "text-amber-600 bg-amber-50", href: "/gestao-interna-9k4m/usuarios?status=PENDING" },
    { label: "Usuários ativos", value: statusCount.ACTIVE ?? 0, icon: UserCheck, tone: "text-emerald-600 bg-emerald-50", href: "/gestao-interna-9k4m/usuarios?status=ACTIVE" },
    { label: "Total de usuários", value: totalUsers, icon: Users, tone: "text-primary bg-primary/10", href: "/gestao-interna-9k4m/usuarios" },
    { label: "Novos cadastros (30 dias)", value: signups30, icon: UserPlus, tone: "text-sky-600 bg-sky-50", href: "/gestao-interna-9k4m/usuarios?sort=recent" },
    { label: "Acessaram (7 dias)", value: active7, icon: Activity, tone: "text-violet-600 bg-violet-50" },
    { label: "Acessaram (30 dias)", value: active30, icon: Activity, tone: "text-violet-600 bg-violet-50" },
    { label: "Empresas cadastradas", value: companies, icon: Building2, tone: "text-[#B85A00] bg-secondary/10" },
    { label: "Funcionários cadastrados", value: employees, icon: IdCard, tone: "text-[#B85A00] bg-secondary/10" },
  ];

  return (
    <>
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">Visão geral</h1>
        <p className="text-sm text-muted-foreground">
          Situação dos acessos e do uso da plataforma.
          {failedLogins24h > 0 && (
            <> · <span className="font-medium text-destructive">{failedLogins24h} tentativa(s) de login com falha nas últimas 24h</span></>
          )}
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          const content = (
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${k.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">{k.value}</p>
                  <p className="truncate text-xs text-muted-foreground">{k.label}</p>
                </div>
              </CardContent>
            </Card>
          );
          return k.href ? (
            <Link key={k.label} href={k.href}>
              {content}
            </Link>
          ) : (
            <div key={k.label}>{content}</div>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-amber-600" />
              Fila de aprovação
            </CardTitle>
            <Link href="/gestao-interna-9k4m/usuarios?status=PENDING" className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {pendingUsers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nenhum cadastro aguardando aprovação. 🎉</p>
            ) : (
              <ul className="divide-y divide-border">
                {pendingUsers.map((u) => (
                  <li key={u.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={`/gestao-interna-9k4m/usuarios/${u.id}`} className="font-semibold text-inovare-deep hover:underline">
                        {u.name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {u.email}
                        {u.organizationName ? ` · ${u.organizationName}` : ""}
                        {u.phone ? ` · ${u.phone}` : ""} · cadastrado {formatRelative(u.createdAt)}
                      </p>
                    </div>
                    <PendingQuickActions userId={u.id} userName={u.name} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Usuários por status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(Object.keys(USER_STATUS_LABELS) as (keyof typeof USER_STATUS_LABELS)[]).map((s) => (
                <Link
                  key={s}
                  href={`/gestao-interna-9k4m/usuarios?status=${s}`}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <Badge variant={USER_STATUS_BADGE[s]}>{USER_STATUS_LABELS[s]}</Badge>
                  <span className="font-semibold tabular-nums">{statusCount[s] ?? 0}</span>
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-violet-600" />
                Acessos vencendo (7 dias)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {expiringSoon.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum acesso vencendo.</p>
              ) : (
                <ul className="space-y-2">
                  {expiringSoon.map((u) => (
                    <li key={u.id} className="flex items-center justify-between gap-2 text-sm">
                      <Link href={`/gestao-interna-9k4m/usuarios/${u.id}`} className="truncate font-medium hover:underline">
                        {u.name}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(u.accessExpiresAt)} ({daysUntil(u.accessExpiresAt)}d)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </>
  );
}
