"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { UserRole } from "@prisma/client";
import {
  Ban,
  CalendarClock,
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Save,
  Shield,
  Trash2,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  deleteUser,
  resetUserPassword,
  revokeUserSessions,
  setAccessExpiry,
  setUserRole,
  suspendUser,
  unlockUser,
  updateAdminNotes,
  updateUserProfile,
} from "@/actions/admin";
import { ActionDialog, TextArea } from "./action-dialog";
import { toDateInput } from "./format";

export function SuspendDialog({
  userId,
  userName,
  disabled,
}: {
  userId: string;
  userName: string;
  disabled?: boolean;
}) {
  const [reason, setReason] = useState("");
  return (
    <ActionDialog
      trigger={
        <>
          <Ban className="h-4 w-4" />
          Suspender
        </>
      }
      triggerVariant="destructive"
      title={`Suspender acesso de ${userName}`}
      description="Todas as sessões abertas do usuário serão encerradas imediatamente e ele não conseguirá entrar até ser reativado."
      confirmLabel="Suspender acesso"
      confirmVariant="destructive"
      successMessage="Acesso suspenso e sessões encerradas."
      disabled={disabled}
      onConfirm={() => suspendUser({ userId, reason })}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`suspend-reason-${userId}`}>Motivo (interno)</Label>
        <TextArea
          id={`suspend-reason-${userId}`}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex.: inadimplência, solicitação do cliente..."
        />
      </div>
    </ActionDialog>
  );
}

export function ExpiryControl({
  userId,
  accessExpiresAt,
}: {
  userId: string;
  accessExpiresAt: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(() => toDateInput(accessExpiresAt));
  const [pending, startTransition] = useTransition();

  function save(nextValue: string | null) {
    startTransition(async () => {
      try {
        const res = await setAccessExpiry({ userId, accessExpiresAt: nextValue });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        if (nextValue === null) setValue("");
        toast.success(nextValue ? "Validade atualizada." : "Prazo de validade removido.");
        router.refresh();
      } catch {
        toast.error("Não foi possível atualizar a validade.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`expiry-${userId}`} className="flex items-center gap-1.5">
        <CalendarClock className="h-4 w-4 text-muted-foreground" />
        Validade do acesso
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`expiry-${userId}`}
          type="date"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-auto flex-1 min-w-[160px]"
          disabled={pending}
        />
        <Button type="button" size="sm" onClick={() => save(value || null)} disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar
        </Button>
      </div>
      {accessExpiresAt && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto px-0 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => save(null)}
          disabled={pending}
        >
          Remover prazo (acesso sem expiração)
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Deixe em branco para acesso contínuo. Se o usuário estiver expirado, informar uma data
        futura ou remover o prazo o reativa.
      </p>
    </div>
  );
}

export function RoleControl({
  userId,
  userName,
  role,
  isSelf,
}: {
  userId: string;
  userName: string;
  role: UserRole;
  isSelf: boolean;
}) {
  const nextRole: UserRole = role === "ADMIN" ? "USER" : "ADMIN";
  const nextLabel = nextRole === "ADMIN" ? "Administrador" : "Usuário";

  return (
    <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
      <div className="space-y-0.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Shield className="h-4 w-4 text-muted-foreground" />
          Papel: {role === "ADMIN" ? "Administrador" : "Usuário"}
        </p>
        <p className="text-xs text-muted-foreground">
          {isSelf
            ? "Você não pode alterar o próprio papel."
            : "Alterar o papel encerra todas as sessões ativas."}
        </p>
      </div>
      <ActionDialog
        trigger={`Tornar ${nextLabel}`}
        title={`Alterar papel de ${userName}`}
        description={
          nextRole === "ADMIN"
            ? "Este usuário terá acesso total ao Painel Administrativo e poderá gerenciar outros usuários."
            : "Este usuário perderá o acesso ao Painel Administrativo e voltará a ser um usuário comum."
        }
        confirmLabel={`Tornar ${nextLabel}`}
        confirmVariant={nextRole === "ADMIN" ? "default" : "destructive"}
        successMessage={`Papel alterado para ${nextLabel}.`}
        disabled={isSelf}
        onConfirm={() => setUserRole({ userId, role: nextRole })}
      />
    </div>
  );
}

export function ResetPasswordDialog({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function handleClose() {
    const hadPassword = Boolean(tempPassword);
    setOpen(false);
    setTempPassword(null);
    setCopied(false);
    if (hadPassword) router.refresh();
  }

  function handleGenerate() {
    startTransition(async () => {
      try {
        const res = await resetUserPassword({ userId });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        setTempPassword(res.data.tempPassword);
        toast.success("Senha redefinida com sucesso.");
      } catch {
        toast.error("Não foi possível redefinir a senha.");
      }
    });
  }

  async function handleCopy() {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      toast.success("Senha temporária copiada.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="w-full justify-start" onClick={() => setOpen(true)}>
        <KeyRound className="h-4 w-4" />
        Gerar senha temporária
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          if (!next) handleClose();
          else setOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-md">
          {tempPassword ? (
            <>
              <DialogHeader>
                <DialogTitle>Nova senha temporária gerada</DialogTitle>
                <DialogDescription>
                  Envie esta senha para <strong>{userName}</strong>. Ela não será exibida novamente.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Exibida apenas uma vez
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 select-all rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-base font-bold text-inovare-deep">
                    {tempPassword}
                  </code>
                  <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiada" : "Copiar"}
                  </Button>
                </div>
                <p className="text-xs text-amber-900/80">
                  Todas as sessões anteriores foram encerradas e o usuário precisará definir uma nova
                  senha no próximo login.
                </p>
              </div>
              <DialogFooter>
                <Button type="button" onClick={handleClose}>
                  Fechar
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Redefinir senha de {userName}</DialogTitle>
                <DialogDescription>
                  Uma senha temporária aleatória será gerada, todas as sessões serão encerradas e o
                  usuário será obrigado a trocá-la no próximo login.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleClose} disabled={pending}>
                  Cancelar
                </Button>
                <Button type="button" onClick={handleGenerate} disabled={pending}>
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Gerar nova senha
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RevokeSessionsButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  return (
    <ActionDialog
      trigger={
        <span className="flex w-full items-center gap-2">
          <LogOut className="h-4 w-4" />
          Encerrar todas as sessões
        </span>
      }
      triggerVariant="outline"
      title={`Encerrar sessões de ${userName}`}
      description="O usuário será desconectado de todos os dispositivos e precisará fazer login novamente."
      confirmLabel="Encerrar sessões"
      successMessage="Todas as sessões foram encerradas."
      onConfirm={() => revokeUserSessions({ userId })}
    />
  );
}

export function UnlockUserButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  return (
    <ActionDialog
      trigger={
        <span className="flex w-full items-center gap-2">
          <Unlock className="h-4 w-4" />
          Desbloquear login
        </span>
      }
      triggerVariant="secondary"
      title={`Desbloquear login de ${userName}`}
      description="Isso zera o contador de tentativas falhas e libera o login imediatamente."
      confirmLabel="Desbloquear"
      successMessage="Login desbloqueado."
      onConfirm={() => unlockUser({ userId })}
    />
  );
}

export function EditProfileForm({
  userId,
  initial,
}: {
  userId: string;
  initial: {
    name: string;
    email: string;
    phone: string;
    organizationName: string;
  };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
  const [organizationName, setOrganizationName] = useState(initial.organizationName);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await updateUserProfile({
          userId,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          organizationName: organizationName.trim(),
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Dados cadastrais atualizados.");
        router.refresh();
      } catch {
        toast.error("Não foi possível atualizar os dados.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ep-name">Nome completo</Label>
          <Input
            id="ep-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={120}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-email">E-mail</Label>
          <Input
            id="ep-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-phone">Telefone / WhatsApp</Label>
          <Input
            id="ep-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(87) 9 0000-0000"
            maxLength={30}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-org">Empresa / Escritório</Label>
          <Input
            id="ep-org"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            maxLength={200}
          />
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar alterações
        </Button>
      </div>
    </form>
  );
}

export function AdminNotesForm({
  userId,
  initialNotes,
}: {
  userId: string;
  initialNotes: string;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(initialNotes);
  const [pending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      try {
        const res = await updateAdminNotes({ userId, notes });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Anotações internas salvas.");
        router.refresh();
      } catch {
        toast.error("Não foi possível salvar as anotações.");
      }
    });
  }

  return (
    <div className="space-y-3">
      <TextArea
        id="admin-notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={5000}
        placeholder="Registre observações internas sobre pagamento, contrato ou suporte (não visível para o usuário)."
        className="min-h-[100px]"
      />
      <div className="flex justify-end">
        <Button type="button" size="sm" variant="outline" onClick={handleSave} disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar anotações
        </Button>
      </div>
    </div>
  );
}

export function DeleteUserDialog({
  userId,
  userName,
  userEmail,
  disabled,
}: {
  userId: string;
  userName: string;
  userEmail: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [pending, startTransition] = useTransition();

  const matches = confirmEmail.trim().toLowerCase() === userEmail.toLowerCase();

  function handleDelete() {
    if (!matches) return;
    startTransition(async () => {
      try {
        const res = await deleteUser({ userId, confirmEmail });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Usuário excluído permanentemente.");
        setOpen(false);
        router.push("/gestao-interna-9k4m/usuarios");
        router.refresh();
      } catch {
        toast.error("Não foi possível excluir o usuário.");
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        className="w-full justify-start"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
        Excluir usuário
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          if (!next) setConfirmEmail("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir {userName}</DialogTitle>
            <DialogDescription>
              Esta ação é <strong>irreversível</strong> e remove todas as empresas, turnos,
              funcionários e escalas vinculados a esta conta.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="del-confirm">
              Digite <strong>{userEmail}</strong> para confirmar
            </Label>
            <Input
              id="del-confirm"
              type="email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={userEmail}
              autoComplete="off"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(false);
                setConfirmEmail("");
              }}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={!matches || pending}
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir permanentemente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
