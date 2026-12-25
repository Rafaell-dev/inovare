"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LayoutDashboard, Users, ScrollText, ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { ADMIN_LOGIN_PATH } from "@/lib/admin-path";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/gestao-interna-9k4m", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/gestao-interna-9k4m/usuarios", label: "Usuários", icon: Users, exact: false },
  { href: "/gestao-interna-9k4m/auditoria", label: "Auditoria", icon: ScrollText, exact: false },
];

export function AdminNav({ userName, pendingCount }: { userName: string; pendingCount: number }) {
  const pathname = usePathname();

  return (
    <aside className="border-b border-border bg-inovare-deep text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="flex h-full flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#E4770C]" />
            <div className="leading-tight min-w-0">
              <p className="font-heading text-sm font-extrabold truncate">Painel Administrativo</p>
              <p className="text-[11px] text-white/60 truncate">Nova Jornada · Inovare</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
              title="Voltar ao sistema"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Sistema</span>
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: ADMIN_LOGIN_PATH })}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.href === "/gestao-interna-9k4m/usuarios" && pendingCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#E4770C] px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden space-y-1 border-t border-white/10 pt-4 lg:block">
          <p className="truncate px-3 text-xs text-white/60">{userName}</p>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao sistema
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </div>
    </aside>
  );
}
