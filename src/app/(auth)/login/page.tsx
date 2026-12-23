"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Loader2, LogIn, Mail, Lock, ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INOVARE_BRAND } from "@/types/domain";
import { LOGIN_ERROR_MESSAGES } from "@/lib/user-status";
import { AuthBrandPanel } from "../auth-brand-panel";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sessao") === "encerrada") {
      toast.info("Sua sessão foi encerrada. Faça login novamente.");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Informe seu e-mail e sua senha.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (result?.error) {
        const statusMessage = result.code ? LOGIN_ERROR_MESSAGES[result.code] : undefined;
        if (statusMessage) {
          toast.warning(statusMessage, { duration: 8000 });
        } else {
          toast.error("E-mail ou senha inválidos. Verifique suas credenciais.");
        }
        return;
      }

      toast.success("Acesso realizado com sucesso!");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Não foi possível conectar ao servidor. Tente novamente.");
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
          {/* Logo mobile */}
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

          <div className="rounded-2xl border border-border bg-white p-7 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <div className="h-1 w-12 rounded-full bg-[#E4770C] mb-3" />
              <h2 className="font-heading text-2xl font-extrabold text-inovare-deep">
                Entrar na plataforma
              </h2>
              <p className="text-sm text-muted-foreground">
                Acesse sua área de escalas, simulações e documentos trabalhistas.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div className="space-y-1.5">
                <Label htmlFor="password">Senha</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    className="pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full font-semibold"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    Acessar painel
                  </>
                )}
              </Button>
            </form>

            <div className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
              Ainda não tem conta?{" "}
              <Link
                href="/cadastro"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:text-[#E4770C] transition-colors"
              >
                Solicitar acesso
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {INOVARE_BRAND.name} · {INOVARE_BRAND.website}
          </p>
        </motion.div>
      </main>
    </div>
  );
}
