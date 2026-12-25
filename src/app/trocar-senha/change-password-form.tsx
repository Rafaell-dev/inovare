"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { KeyRound, Loader2, Eye, EyeOff, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeOwnPassword } from "@/actions/account";

export function ChangePasswordForm({
  forced,
  expired,
  rotationDays,
  userName,
}: {
  forced: boolean;
  expired: boolean;
  rotationDays: number;
  userName: string;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pending, startTransition] = useTransition();

  const rules = [
    { ok: newPassword.length >= 8, label: "Pelo menos 8 caracteres" },
    { ok: /[A-Z]/.test(newPassword), label: "Uma letra maiúscula" },
    { ok: /[a-z]/.test(newPassword), label: "Uma letra minúscula" },
    { ok: /[0-9]/.test(newPassword), label: "Um número" },
    { ok: /[^A-Za-z0-9]/.test(newPassword), label: "Um caractere especial" },
  ];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newPassword !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    startTransition(async () => {
      const res = await changeOwnPassword({ currentPassword, newPassword });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Senha alterada com sucesso!");
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-white p-7 shadow-sm space-y-6">
      <div className="space-y-1.5">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">
          {expired
            ? "Sua senha expirou"
            : forced
              ? "Defina uma nova senha"
              : "Alterar senha"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {expired
            ? `Por política de segurança, a senha deve ser renovada a cada ${rotationDays} dias. Crie uma nova senha pessoal (não reutilize as últimas 5).`
            : forced
              ? `Olá${userName ? `, ${userName.split(" ")[0]}` : ""}! Sua primeira senha aleatória ou temporária precisa ser substituída por uma senha pessoal para continuar.`
              : "Informe sua senha atual e escolha uma nova senha forte."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="current">
            {forced && !expired ? "Senha temporária / atual" : "Senha atual"}
          </Label>
          <div className="relative">
            <Input
              id="current"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              aria-label={showPasswords ? "Ocultar senhas" : "Mostrar senhas"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-primary"
            >
              {showPasswords ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new">Nova senha</Label>
          <Input
            id="new"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            maxLength={72}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirmar nova senha</Label>
          <Input
            id="confirm"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>

        <ul className="grid grid-cols-1 gap-1 rounded-lg bg-muted/50 p-3 text-xs">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={
                rule.ok
                  ? "flex items-center gap-1.5 font-medium text-emerald-700"
                  : "flex items-center gap-1.5 text-muted-foreground"
              }
            >
              <Check
                className={rule.ok ? "h-3.5 w-3.5 opacity-100" : "h-3.5 w-3.5 opacity-30"}
              />
              {rule.label}
            </li>
          ))}
        </ul>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="h-4 w-4" />
          )}
          Salvar nova senha
        </Button>
      </form>

      <div className="flex justify-between border-t border-border pt-4 text-sm">
        {forced ? (
          <span />
        ) : (
          <Link href="/" className="font-semibold text-primary hover:underline">
            Voltar
          </Link>
        )}
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="text-muted-foreground hover:text-destructive"
        >
          Sair da conta
        </button>
      </div>
    </div>
  );
}
