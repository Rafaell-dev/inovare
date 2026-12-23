"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { approveUser, rejectUser } from "@/actions/admin";
import { ActionDialog, TextArea } from "./action-dialog";

export function ApproveDialog({
  userId,
  userName,
  label = "Aprovar",
  size = "sm",
}: {
  userId: string;
  userName: string;
  label?: string;
  size?: "sm" | "default";
}) {
  const [expiry, setExpiry] = useState("");
  return (
    <ActionDialog
      trigger={
        <>
          <Check className="h-4 w-4" />
          {label}
        </>
      }
      triggerVariant="default"
      triggerSize={size}
      title={`${label} acesso de ${userName}`}
      description="O usuário poderá entrar no sistema imediatamente com o e-mail e a senha cadastrados."
      confirmLabel={label}
      successMessage="Acesso liberado."
      onConfirm={() => approveUser({ userId, accessExpiresAt: expiry || null })}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`exp-${userId}`}>Acesso válido até (opcional)</Label>
        <Input
          id={`exp-${userId}`}
          type="date"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">Deixe em branco para acesso sem data de expiração.</p>
      </div>
    </ActionDialog>
  );
}

export function RejectDialog({ userId, userName }: { userId: string; userName: string }) {
  const [reason, setReason] = useState("");
  return (
    <ActionDialog
      trigger={
        <>
          <X className="h-4 w-4" />
          Recusar
        </>
      }
      title={`Recusar cadastro de ${userName}`}
      description="O usuário não conseguirá acessar o sistema. O motivo fica registrado apenas internamente."
      confirmLabel="Recusar cadastro"
      confirmVariant="destructive"
      successMessage="Cadastro recusado."
      onConfirm={() => rejectUser({ userId, reason })}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`reason-${userId}`}>Motivo (interno)</Label>
        <TextArea
          id={`reason-${userId}`}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex.: cadastro duplicado, não é cliente..."
        />
      </div>
    </ActionDialog>
  );
}

export function PendingQuickActions({ userId, userName }: { userId: string; userName: string }) {
  return (
    <div className="flex shrink-0 gap-2">
      <RejectDialog userId={userId} userName={userName} />
      <ApproveDialog userId={userId} userName={userName} />
    </div>
  );
}
