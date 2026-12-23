"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeOwnPassword } from "@/actions/account";

export function ChangePasswordForm({
  forced,
  userName,
}: {
  forced: boolean;
  userName: string;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();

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
          {forced ? "Defina uma nova senha" : "Alterar senha"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {forced
            ? `Olá${userName ? `, ${userName.split(" ")[0]}` : ""}! Sua senha foi definida pelo administrador. Por segurança, crie uma senha pessoal para continuar.`
            : "Informe sua senha atual e escolha uma nova senha."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="current">{forced ? "Senha temporária" : "Senha atual"}</Label>
          <Input
            id="current"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new">Nova senha</Label>
          <Input
            id="new"
            type="password"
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
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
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
