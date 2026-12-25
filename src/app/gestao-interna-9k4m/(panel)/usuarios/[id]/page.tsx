import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  HardDrive,
  IdCard,
  KeyRound,
  Lock,
  MessageCircle,
  ScrollText,
  ShieldAlert,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminPage } from "@/lib/session";
import { AUDIT_ACTION_LABELS, type AuditAction } from "@/lib/audit";
import {
  LOGIN_REASON_LABELS,
  USER_STATUS_BADGE,
  USER_STATUS_LABELS,
} from "@/lib/user-status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, formatRelative } from "@/components/admin/format";
import { ApproveDialog, RejectDialog } from "@/components/admin/pending-quick-actions";
import {
  AdminNotesForm,
  DeleteUserDialog,
  EditProfileForm,
  ExpiryControl,
  ResetPasswordDialog,
  RevokeSessionsButton,
  RoleControl,
  SuspendDialog,
  UnlockUserButton,
} from "@/components/admin/user-detail-actions";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildWhatsappUrl(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}`;
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const currentAdmin = await requireAdminPage();
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      phone: true,
      organizationName: true,
      signupNote: true,
      approvedAt: true,
      approvedById: true,
      statusReason: true,
      accessExpiresAt: true,
      lastLoginAt: true,
      lastSeenAt: true,
      failedLoginCount: true,
      lockedUntil: true,
      mustChangePassword: true,
      adminNotes: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    notFound();
  }

  const [approver, companies, scheduleEntriesCount, loginAttempts, auditLogs] = await Promise.all([
    user.approvedById
      ? prisma.user.findUnique({
          where: { id: user.approvedById },
          select: { name: true },
        })
      : Promise.resolve(null),
    // LGPD: apenas metadados das empresas e contagens (nunca CPF/salário dos funcionários)
    prisma.company.findMany({
      where: { userId: id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        cityState: true,
        activityType: true,
        createdAt: true,
        logoDataUrl: true,
        _count: {
          select: {
            employees: true,
            shifts: true,
            monthConfigs: true,
          },
        },
      },
    }),
    prisma.scheduleEntry.count({
      where: { employee: { company: { userId: id } } },
    }),
    prisma.loginAttempt.findMany({
      where: { OR: [{ userId: id }, { email: user.email }] },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: { targetId: id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const now = new Date();
  const isSelf = currentAdmin.id === user.id;
  const isLocked = Boolean(user.lockedUntil && user.lockedUntil > now);
  const totalEmployees = companies.reduce((sum, c) => sum + c._count.employees, 0);
  const totalShifts = companies.reduce((sum, c) => sum + c._count.shifts, 0);
  const totalLogoBytes = companies.reduce(
    (sum, c) => sum + Buffer.byteLength(c.logoDataUrl ?? "", "utf8"),
    0
  );
  const whatsappUrl = buildWhatsappUrl(user.phone);

  return (
    <>
      <div className="space-y-3">
        <Link
          href="/gestao-interna-9k4m/usuarios"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para usuários
        </Link>

        <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">
                {user.name}
              </h1>
              <Badge variant={USER_STATUS_BADGE[user.status]}>
                {USER_STATUS_LABELS[user.status]}
              </Badge>
              {user.role === "ADMIN" && <Badge variant="navySoft">Administrador</Badge>}
              {isLocked && (
                <Badge variant="destructive">
                  <Lock className="h-3 w-3" />
                  Login bloqueado
                </Badge>
              )}
              {user.mustChangePassword && (
                <Badge variant="warning">
                  <KeyRound className="h-3 w-3" />
                  Troca de senha pendente
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {user.email}
              {user.organizationName ? ` · ${user.organizationName}` : ""}
              {user.phone ? ` · ${user.phone}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              Cadastro em {formatDateTime(user.createdAt)}
              {user.approvedAt
                ? ` · Aprovado em ${formatDateTime(user.approvedAt)}${approver ? ` por ${approver.name}` : ""}`
                : ""}
              {" · "}Último login: {formatRelative(user.lastLoginAt)}
              {" · "}Última atividade: {formatRelative(user.lastSeenAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {whatsappUrl && (
              <Button asChild size="sm" variant="outline">
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  WhatsApp
                </a>
              </Button>
            )}
            {user.status === "PENDING" && (
              <>
                <RejectDialog userId={user.id} userName={user.name} />
                <ApproveDialog userId={user.id} userName={user.name} />
              </>
            )}
            {user.status === "ACTIVE" && (
              <SuspendDialog userId={user.id} userName={user.name} disabled={isSelf} />
            )}
            {(user.status === "SUSPENDED" ||
              user.status === "REJECTED" ||
              user.status === "EXPIRED") && (
              <ApproveDialog userId={user.id} userName={user.name} label="Reativar" />
            )}
          </div>
        </header>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
                {companies.length}
              </p>
              <p className="text-xs text-muted-foreground">Empresas</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary/10 text-[#B85A00]">
              <IdCard className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
                {totalEmployees}
              </p>
              <p className="text-xs text-muted-foreground">Funcionários (contagem)</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
                {scheduleEntriesCount}
              </p>
              <p className="text-xs text-muted-foreground">
                Lançamentos ({totalShifts} turno{totalShifts === 1 ? "" : "s"})
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
                {formatBytes(totalLogoBytes)}
              </p>
              <p className="text-xs text-muted-foreground">Armazenamento de logos</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {(user.statusReason || user.signupNote) && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardContent className="space-y-2 p-4 text-sm">
                {user.statusReason && (
                  <p>
                    <strong className="text-inovare-deep">Motivo do status atual:</strong>{" "}
                    <span className="text-muted-foreground">{user.statusReason}</span>
                  </p>
                )}
                {user.signupNote && (
                  <p>
                    <strong className="text-inovare-deep">Observação no cadastro:</strong>{" "}
                    <span className="text-muted-foreground">{user.signupNote}</span>
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dados cadastrais</CardTitle>
            </CardHeader>
            <CardContent>
              <EditProfileForm
                userId={user.id}
                initial={{
                  name: user.name,
                  email: user.email,
                  phone: user.phone ?? "",
                  organizationName: user.organizationName ?? "",
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Anotações internas</CardTitle>
            </CardHeader>
            <CardContent>
              <AdminNotesForm userId={user.id} initialNotes={user.adminNotes ?? ""} />
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">Empresas do assinante</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Empresa</th>
                    <th className="px-4 py-2.5 font-semibold">Cidade/UF</th>
                    <th className="px-4 py-2.5 font-semibold">Atividade</th>
                    <th className="px-4 py-2.5 font-semibold text-center">Funcionários</th>
                    <th className="px-4 py-2.5 font-semibold text-center">Turnos</th>
                    <th className="px-4 py-2.5 font-semibold">Criada em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {companies.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                        Nenhuma empresa cadastrada.
                      </td>
                    </tr>
                  )}
                  {companies.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-medium text-inovare-deep">{c.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{c.cityState || "—"}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline">
                          {c.activityType === "COMERCIO" ? "Comércio" : "Geral"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums">{c._count.employees}</td>
                      <td className="px-4 py-2.5 text-center tabular-nums">{c._count.shifts}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                        {formatDate(c.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground">
              LGPD: apenas metadados e contagens são exibidos no painel administrativo. Dados
              pessoais dos funcionários (CPF e salário) permanecem restritos ao assinante.
            </p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Controle de acesso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ExpiryControl
                userId={user.id}
                accessExpiresAt={user.accessExpiresAt?.toISOString() ?? null}
              />
              <RoleControl
                userId={user.id}
                userName={user.name}
                role={user.role}
                isSelf={isSelf}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Segurança</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {isLocked && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  Login bloqueado até {formatDateTime(user.lockedUntil)}.
                </p>
              )}
              {!isLocked && user.failedLoginCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {user.failedLoginCount} tentativa(s) falha(s) acumulada(s).
                </p>
              )}
              <div className="flex flex-col gap-2">
                <ResetPasswordDialog userId={user.id} userName={user.name} />
                <RevokeSessionsButton userId={user.id} userName={user.name} />
                {(isLocked || user.failedLoginCount > 0) && (
                  <UnlockUserButton userId={user.id} userName={user.name} />
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5 text-base text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Zona de perigo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">
                {isSelf
                  ? "Você não pode excluir a própria conta de administrador."
                  : "Exclui permanentemente o usuário e todos os seus dados (empresas, turnos, funcionários e escalas)."}
              </p>
              <DeleteUserDialog
                userId={user.id}
                userName={user.name}
                userEmail={user.email}
                disabled={isSelf}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ScrollText className="h-4 w-4 text-primary" />
              Histórico de auditoria
            </CardTitle>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Nenhum registro de auditoria para este usuário.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {auditLogs.map((log) => (
                  <li key={log.id} className="space-y-0.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-inovare-deep">
                        {AUDIT_ACTION_LABELS[log.action as AuditAction] ?? log.action}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Por: {log.actorName || "Sistema"}
                      {log.ip ? ` · IP ${log.ip}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-[#B85A00]" />
              Tentativas de login recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loginAttempts.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Nenhuma tentativa de login registrada.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {loginAttempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant={a.success ? "success" : "destructive"}>
                          {a.success ? "Sucesso" : "Falha"}
                        </Badge>
                        {!a.success && a.reason && (
                          <span className="truncate text-xs text-muted-foreground">
                            {LOGIN_REASON_LABELS[a.reason] ?? a.reason}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {a.ip ? `IP ${a.ip}` : "IP indisponível"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateTime(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
