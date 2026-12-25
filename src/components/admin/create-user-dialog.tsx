"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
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
import { createUser } from "@/actions/admin";

interface CreatedResult {
  userId: string;
  tempPassword: string;
  email: string;
}

export function CreateUserDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [created, setCreated] = useState<CreatedResult | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [accessExpiresAt, setAccessExpiresAt] = useState("");

  function resetForm() {
    setName("");
    setEmail("");
    setPhone("");
    setOrganizationName("");
    setRole("USER");
    setAccessExpiresAt("");
    setCopied(false);
    setCreated(null);
  }

  function handleClose() {
    const didCreate = Boolean(created);
    setOpen(false);
    resetForm();
    if (didCreate) {
      router.refresh();
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await createUser({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          organizationName: organizationName.trim(),
          role,
          accessExpiresAt: accessExpiresAt || null,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        setCreated({
          userId: res.data.userId,
          tempPassword: res.data.tempPassword,
          email: email.trim().toLowerCase(),
        });
        toast.success("Usuário criado e liberado com sucesso.");
      } catch {
        toast.error("Não foi possível criar o usuário.");
      }
    });
  }

  async function handleCopy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.tempPassword);
      setCopied(true);
      toast.success("Senha temporária copiada.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" />
        Novo usuário
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          if (!next) handleClose();
          else setOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {created ? (
            <>
              <DialogHeader>
                <DialogTitle>Usuário criado com sucesso</DialogTitle>
                <DialogDescription>
                  A conta <strong>{created.email}</strong> já está ativa. Envie a senha temporária
                  abaixo ao usuário.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Senha temporária (exibida apenas uma vez)
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 select-all rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-base font-bold text-inovare-deep">
                    {created.tempPassword}
                  </code>
                  <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiada" : "Copiar senha"}
                  </Button>
                </div>
                <p className="text-xs text-amber-900/80">
                  Por segurança, o usuário será obrigado a definir uma nova senha pessoal no primeiro
                  acesso.
                </p>
              </div>

              <DialogFooter>
                <Button asChild variant="outline">
                  <Link href={`/gestao-interna-9k4m/usuarios/${created.userId}`}>Abrir ficha</Link>
                </Button>
                <Button type="button" onClick={handleClose}>
                  Fechar
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Criar novo usuário</DialogTitle>
                <DialogDescription>
                  Usuários criados pelo painel já entram ativos com uma empresa padrão e senha
                  temporária.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cu-name">Nome completo</Label>
                  <Input
                    id="cu-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nome do responsável"
                    minLength={2}
                    maxLength={120}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cu-email">E-mail</Label>
                  <Input
                    id="cu-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cliente@empresa.com.br"
                    maxLength={254}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="cu-phone">Telefone / WhatsApp</Label>
                    <Input
                      id="cu-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(87) 9 0000-0000"
                      maxLength={30}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cu-org">Empresa / Escritório</Label>
                    <Input
                      id="cu-org"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="Nome da empresa"
                      maxLength={200}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="cu-role">Papel</Label>
                    <select
                      id="cu-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="USER">Usuário</option>
                      <option value="ADMIN">Administrador</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cu-expiry">Acesso válido até (opcional)</Label>
                    <Input
                      id="cu-expiry"
                      type="date"
                      value={accessExpiresAt}
                      onChange={(e) => setAccessExpiresAt(e.target.value)}
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={handleClose} disabled={pending}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={pending}>
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    Criar usuário
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
