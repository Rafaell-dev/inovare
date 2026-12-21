"use client";

import { motion } from "framer-motion";
import {
  Scale,
  CalendarRange,
  ShieldCheck,
  TrendingUp,
  Clock,
  Sun,
  Store,
  RefreshCw,
  Headphones,
  Briefcase,
  UserCheck,
  HeartPulse,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LEGAL_BASIS } from "@/core/labor-rules";
import { cn } from "@/lib/utils";

const TIMELINE_STAGES = [
  {
    period: "Até 15/12/2026",
    hours: "44h",
    divisor: "Divisor 220",
    rest: "1 folga/sem",
    daily: "Até 8h/dia (ou 7h20 em 6×1)",
    title: "Regra atual (transição)",
    tone: "slate" as const,
    summary:
      "Mantém-se a jornada constitucional clássica de 44 horas semanais com mínimo de 1 descanso semanal remunerado.",
  },
  {
    period: "16/12/2026 a 15/12/2027",
    hours: "42h",
    divisor: "Divisor 210",
    rest: "2 folgas/sem",
    daily: "Até 8h/dia (8h24 em 5×2 com acordo)",
    title: "1ª fase · Redução intermediária",
    tone: "orange" as const,
    summary:
      "Redução obrigatória para 42h semanais, 2 folgas semanais e divisor 210. No 5×2, admite-se até 8h24/dia mediante habilitação legal ou acordo.",
  },
  {
    period: "A partir de 16/12/2027",
    hours: "40h",
    divisor: "Divisor 200",
    rest: "2 folgas/sem",
    daily: "Até 8h/dia (ex.: 5×2 clássico)",
    title: "Regime definitivo",
    tone: "navy" as const,
    summary:
      "Consolidação da jornada de 40 horas semanais, 2 folgas semanais remuneradas e divisor 200 sem qualquer redução salarial.",
  },
];

const RULE_CARDS = [
  {
    icon: ShieldCheck,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    title: "O salário mensal não muda",
    description:
      "É proibida a redução salarial em razão da diminuição da jornada semanal de 44h para 42h e depois 40h.",
    legal: LEGAL_BASIS.SALARY_IMMUTABILITY,
  },
  {
    icon: TrendingUp,
    color: "bg-amber-50 text-[#b85a00] border-amber-200",
    title: "A hora fica mais cara (220 → 210 → 200)",
    description:
      "Com o mesmo salário dividido por menos horas mensais, o valor da hora normal, da hora extra e do adicional noturno aumenta proporcionalmente.",
    legal: LEGAL_BASIS.DIVISOR,
  },
  {
    icon: CalendarRange,
    color: "bg-primary/10 text-primary border-primary/20",
    title: "2 folgas semanais obrigatórias",
    description:
      "A partir de 16/12/2026 passam a valer 2 descansos semanais remunerados, vedado ultrapassar 6 dias consecutivos de trabalho.",
    legal: LEGAL_BASIS.WEEKLY_REST,
  },
  {
    icon: Clock,
    color: "bg-sky-50 text-sky-700 border-sky-200",
    title: "Limite diário: 8h (ou 8h24 no 5×2)",
    description:
      "O limite ordinário segue em 8h/dia (teto absoluto de 10h com HE). Na fase 42h, é possível praticar 8h24/dia em 5 dias com base legal/acordo.",
    legal: LEGAL_BASIS.LIMIT_8H24,
  },
  {
    icon: Sun,
    color: "bg-rose-50 text-rose-700 border-rose-200",
    title: "Domingo da mulher (CLT Art. 386)",
    description:
      "Mulheres em escala aos domingos mantêm direito à escala de revezamento quinzenal: folga dominical ao menos a cada 2 semanas.",
    legal: LEGAL_BASIS.WOMAN_SUNDAY,
  },
  {
    icon: Store,
    color: "bg-orange-50 text-[#b85a00] border-orange-200",
    title: "Domingo no comércio (Lei 10.101/2000)",
    description:
      "Nas empresas de comércio, o repouso semanal remunerado deve coincidir com o domingo ao menos uma vez a cada 3 semanas.",
    legal: LEGAL_BASIS.COMMERCE_SUNDAY,
  },
  {
    icon: RefreshCw,
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    title: "Interjornada de 11h e 35h",
    description:
      "Entre o fim de uma jornada e o início da próxima deve haver no mínimo 11h de descanso. Com 1 folga semanal, soma-se 24h (total 35h).",
    legal: LEGAL_BASIS.INTERJORNADA,
  },
  {
    icon: HeartPulse,
    color: "bg-violet-50 text-violet-700 border-violet-200",
    title: "Escala 12×36 (Portaria MTE 2.141/2026)",
    description:
      "Plantões de 12h seguidos de 36h ininterruptas de descanso permanecem válidos e não entram na redução linear para 40h.",
    legal: LEGAL_BASIS.ESCALA_12X36,
  },
  {
    icon: Headphones,
    color: "bg-cyan-50 text-cyan-800 border-cyan-200",
    title: "Telemarketing / NR-17 (Portaria MTE 2.141/2026)",
    description:
      "Redução escalonada específica: 36h/sem (7h12/dia), caindo para 34h/sem em 16/12/2027 e 30h/sem em 16/12/2028.",
    legal: LEGAL_BASIS.TELEMARKETING,
  },
  {
    icon: Briefcase,
    color: "bg-slate-100 text-slate-700 border-slate-200",
    title: "Jornadas especiais (Portaria MTE 2.141/2026)",
    description:
      "Categorias com jornada legal diferenciada (ex.: bancários, jornalistas, telefonistas) seguem apuração específica pela média mensal.",
    legal: LEGAL_BASIS.SPECIAL_SHIFT,
  },
  {
    icon: UserCheck,
    color: "bg-teal-50 text-teal-700 border-teal-200",
    title: "Fora da base / Art. 62 CLT",
    description:
      "Cargos de confiança, externos sem controle de horário e teletrabalho por produção ficam fora da apuração padrão de limite semanal.",
    legal: LEGAL_BASIS.OUT_OF_BASE,
  },
  {
    icon: BookOpen,
    color: "bg-blue-50 text-primary border-blue-200",
    title: "Acordo de compensação e documentos",
    description:
      "Para adotar 8h24/dia ou compensações internas, formalize aditivo contratual, acordo de compensação, comunicado e termo de ciência.",
    legal: LEGAL_BASIS.COMPENSATION,
  },
];

export function ChangesTab() {
  return (
    <div className="space-y-6">
      {/* Banner introdutório */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl inovare-gradient p-6 sm:p-8 text-white shadow-md"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#E4770C]/20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-3 max-w-3xl">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#E4770C]/50 bg-[#E4770C]/15 px-3 py-1 text-xs font-semibold text-[#FFD2A6]">
            <Scale className="h-3.5 w-3.5" />
            Guia visual da Nova Jornada · EC 141/2026 & Portaria MTE 2.141/2026
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight">
            O que muda na rotina da sua empresa
          </h2>
          <p className="text-sm sm:text-base text-white/85 leading-relaxed">
            Entenda de forma direta a linha do tempo de redução da jornada de{" "}
            <strong>44h → 42h → 40h</strong>, o impacto nos divisores salariais
            e as exceções regulamentadas para manter sua equipe 100% regular.
          </p>
        </div>
      </motion.div>

      {/* Linha do tempo animada */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Linha do tempo da transição</CardTitle>
          <CardDescription>
            As datas de corte são aplicadas automaticamente no modo{" "}
            <strong>Automática pela data</strong> da aba Escala.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            {TIMELINE_STAGES.map((stage, idx) => (
              <motion.div
                key={stage.hours}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border p-5 transition-shadow hover:shadow-md",
                  stage.tone === "orange"
                    ? "border-secondary/40 bg-gradient-to-b from-amber-50/70 to-white ring-1 ring-secondary/15"
                    : stage.tone === "navy"
                      ? "border-primary/35 bg-gradient-to-b from-primary/5 to-white"
                      : "border-border bg-muted/35"
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        stage.tone === "orange"
                          ? "secondary"
                          : stage.tone === "navy"
                            ? "default"
                            : "outline"
                      }
                    >
                      {stage.period}
                    </Badge>
                    {idx < 2 && (
                      <ArrowRight className="hidden lg:block h-4 w-4 text-muted-foreground" />
                    )}
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={cn(
                        "font-heading text-4xl font-extrabold tabular-nums",
                        stage.tone === "orange"
                          ? "text-[#E4770C]"
                          : stage.tone === "navy"
                            ? "text-primary"
                            : "text-inovare-slate"
                      )}
                    >
                      {stage.hours}
                    </span>
                    <span className="text-sm font-semibold text-muted-foreground">
                      / semana
                    </span>
                  </div>

                  <p className="font-heading text-base font-bold text-inovare-deep">
                    {stage.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {stage.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border/80 flex flex-wrap gap-1.5">
                  <Badge variant="navySoft" className="text-[11px] tabular-nums">
                    {stage.divisor}
                  </Badge>
                  <Badge variant="success" className="text-[11px]">
                    {stage.rest}
                  </Badge>
                  <span className="w-full text-[11px] text-muted-foreground pt-1">
                    {stage.daily}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Cards de regras com base legal exata */}
      <div className="space-y-3">
        <h3 className="font-heading text-xl font-bold text-inovare-deep">
          Regras detalhadas e base legal
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {RULE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * idx }}
              >
                <Card className="h-full flex flex-col justify-between hover:border-primary/30 hover:shadow-md transition-all">
                  <CardContent className="p-5 space-y-3 flex-1 flex flex-col">
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                          card.color
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <h4 className="font-heading text-base font-bold text-inovare-deep leading-snug pt-0.5">
                        {card.title}
                      </h4>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground flex-1">
                      {card.description}
                    </p>

                    <div className="rounded-lg bg-muted/60 border border-border/80 px-3 py-2 text-[11px] leading-snug text-inovare-slate">
                      <span className="font-bold text-primary">Base legal:</span>{" "}
                      {card.legal}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
