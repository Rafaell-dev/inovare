"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ADMIN_BASE_PATH } from "@/lib/admin-path";
import { LOGIN_ERROR_MESSAGES } from "@/lib/user-status";
import { INOVARE_BRAND } from "@/types/domain";

function getSafeAdminTarget(rawCallback: string | null): string {
  if (
    rawCallback &&
    rawCallback.startsWith(ADMIN_BASE_PATH) &&
    !rawCallback.startsWith("//") &&
    !rawCallback.includes("\\")
  ) {
    return rawCallback;
  }
  return ADMIN_BASE_PATH;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [targetPath, setTargetPath] = useState(ADMIN_BASE_PATH);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sessao") === "encerrada") {
      toast.info("Sua sessão administrativa foi encerrada. Faça login novamente.");
    }
    setTargetPath(getSafeAdminTarget(params.get("callbackUrl")));
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Informe o e-mail e a senha de administrador.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("admin-credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (result?.error) {
        const statusMessage = result.code
          ? LOGIN_ERROR_MESSAGES[result.code]
          : undefined;
        if (statusMessage) {
          toast.warning(statusMessage, { duration: 8000 });
        } else {
          toast.error("Credenciais inválidas.");
        }
        return;
      }

      toast.success("Acesso administrativo liberado!");
      router.push(targetPath);
      router.refresh();
    } catch {
      toast.error("Não foi possível conectar ao servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center inovare-gradient p-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md space-y-6"
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <img
            src="/images/logo-inovare-light.svg"
            alt={INOVARE_BRAND.name}
            className="h-9 w-auto"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FE7001]/40 bg-[#FE7001]/15 px-3 py-0.5 text-[11px] font-semibold text-[#FFD2A6]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FE7001]" />
            Acesso Restrito · Administração
          </span>
        </div>

        <div className="rounded-2xl border border-white/15 bg-white p-7 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-1.5">
            <div className="h-1 w-12 rounded-full bg-[#E4770C] mb-3" />
            <h1 className="font-heading text-2xl font-extrabold text-inovare-deep">
              Login Administrativo
            </h1>
            <p className="text-sm text-muted-foreground">
              Área exclusiva para controle de acessos, aprovações e auditoria.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-email">E-mail do administrador</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="admin-email"
                  type="email"
                  placeholder="admin@inovaregaranhuns.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="admin-password"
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
                  Validando acesso...
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Entrar no painel
                </>
              )}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-white/60">
          Todas as tentativas de acesso são registradas em auditoria.
        </p>
      </motion.div>
    </main>
  );
}
