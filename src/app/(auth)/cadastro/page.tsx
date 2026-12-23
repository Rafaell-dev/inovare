"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Loader2,
  UserPlus,
  User,
  Mail,
  Lock,
  ArrowLeft,
  Eye,
  EyeOff,
  Phone,
  Building2,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INOVARE_BRAND } from "@/types/domain";
import { AuthBrandPanel } from "../auth-brand-panel";

export default function CadastroPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (name.trim().length < 2) {
      toast.error("Informe seu nome completo.");
      return;
    }
    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          phone: phone.trim(),
          organizationName: organizationName.trim(),
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível criar sua conta.");
        return;
      }

      // Sem login automático: o acesso depende de liberação no painel administrativo.
      setPassword("");
      setConfirmPassword("");
      setSubmitted(true);
    } catch {
      toast.error("Erro de comunicação ao criar conta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex bg-background">
      <AuthBrandPanel />

      <main className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 bg-[#F8FAFC]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md space-y-6"
        >
          <div className="flex flex-col items-center text-center lg:hidden space-y-2 pb-2">
            <img
              src="/images/logo-inovare-dark.svg"
              alt={INOVARE_BRAND.name}
              className="h-9 w-auto"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-0.5 text-[11px] font-semibold text-[#9A4A00]">
              Nova Jornada · EC 141/2026
            </span>
          </div>

          {submitted ? (
            <div className="rounded-2xl border border-border bg-white p-7 sm:p-8 shadow-sm space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                <Clock className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h2 className="font-heading text-2xl font-extrabold text-inovare-deep">
                  Cadastro recebido!
                </h2>
                <p className="text-sm text-muted-foreground">
                  Sua conta <strong className="text-foreground">{email.trim().toLowerCase()}</strong>{" "}
                  foi criada e está <strong className="text-foreground">aguardando liberação</strong>{" "}
                  pela equipe administrativa. Assim que o acesso for aprovado, você poderá entrar com o
                  e-mail e a senha cadastrados.
                </p>
              </div>
              <Button asChild size="lg" className="w-full font-semibold">
                <Link href="/login">
                  <ArrowLeft className="h-4 w-4" />
                  Voltar ao login
                </Link>
              </Button>
            </div>
          ) : (
          <div className="rounded-2xl border border-border bg-white p-7 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <div className="h-1 w-12 rounded-full bg-[#E4770C] mb-3" />
              <h2 className="font-heading text-2xl font-extrabold text-inovare-deep">
                Solicitar acesso
              </h2>
              <p className="text-sm text-muted-foreground">
                Preencha seus dados. O acesso é liberado após análise da equipe administrativa.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Nome completo</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Seu nome ou responsável"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="voce@suaempresa.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Telefone / WhatsApp</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="(87) 9 0000-0000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                      maxLength={30}
                      className="pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="organizationName">Empresa / Escritório</Label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="organizationName"
                      type="text"
                      placeholder="Nome da empresa"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      autoComplete="organization"
                      maxLength={200}
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Mín. 6 dígitos"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      className="pl-9 pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      aria-pressed={showPassword}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirmar</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Repita a senha"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                disabled={loading}
                className="w-full font-semibold"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Criando conta...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Solicitar acesso
                  </>
                )}
              </Button>
            </form>

            <div className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
              Já possui conta?{" "}
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:text-[#E4770C] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar ao login
              </Link>
            </div>
          </div>
          )}

          <p className="text-center text-xs text-muted-foreground">
            {INOVARE_BRAND.name} · {INOVARE_BRAND.website}
          </p>
        </motion.div>
      </main>
    </div>
  );
}
