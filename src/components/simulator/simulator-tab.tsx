"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FlaskConical,
  AlertCircle,
  AlertTriangle,
  Info,
  CheckCircle2,
  Moon,
  DollarSign,
  CalendarDays,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  SIMULATOR_PRESETS,
  calculateShiftMetrics,
  formatMinutes,
  simulateTwoWeeks,
} from "@/core/labor-rules";
import { cn, formatBRL } from "@/lib/utils";
import type {
  ActivityType,
  CompanyDTO,
  NightMode,
  RulePeriodKey,
  SimulatorDayInput,
  SimulatorPresetKey,
} from "@/types/domain";

interface SimulatorTabProps {
  company: CompanyDTO;
}

const PRESET_LIST: Array<{
  key: SimulatorPresetKey;
  title: string;
  subtitle: string;
}> = [
  { key: "6x1_44", title: "6×1 · 44h", subtitle: "Regra antiga" },
  { key: "5x2_8h24", title: "5×2 · 8h24", subtitle: "42h em 5 dias" },
  { key: "5x2_8h", title: "5×2 · 8h", subtitle: "40h finais" },
  { key: "6x1_7h20", title: "6×1 · 7h20", subtitle: "Teste em 42h/40h" },
  { key: "12x36", title: "12×36", subtitle: "Plantão alternado" },
  { key: "noturno_5x2", title: "Noturno 5×2", subtitle: "22h–05h urbano" },
];

export function SimulatorTab({ company }: SimulatorTabProps) {
  const [activePreset, setActivePreset] =
    useState<SimulatorPresetKey>("5x2_8h24");
  const [days, setDays] = useState<SimulatorDayInput[]>(() =>
    SIMULATOR_PRESETS["5x2_8h24"].days.map((d) => ({ ...d }))
  );

  const [rulePeriod, setRulePeriod] = useState<RulePeriodKey>("TRANSITION_42");
  const [allow8h24, setAllow8h24] = useState(true);
  const [hasCompensationAgreement, setHasCompensationAgreement] =
    useState(true);
  const [is12x36, setIs12x36] = useState(false);
  const [isWoman, setIsWoman] = useState(false);
  const [activityType, setActivityType] = useState<ActivityType>(
    company.activityType
  );
  const [salary, setSalary] = useState(2200);
  const [extraHourPct, setExtraHourPct] = useState(company.extraHourPct);
  const [nightExtraPct, setNightExtraPct] = useState(company.nightExtraPct);
  const [nightMode, setNightMode] = useState<NightMode>(company.nightMode);

  function applyPreset(key: SimulatorPresetKey) {
    setActivePreset(key);
    const preset = SIMULATOR_PRESETS[key];
    setDays(preset.days.map((d) => ({ ...d })));
    setIs12x36(key === "12x36");
    if (key === "5x2_8h24") {
      setAllow8h24(true);
      setHasCompensationAgreement(true);
    }
  }

  function updateDay(index: number, patch: Partial<SimulatorDayInput>) {
    setDays((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...patch } : d))
    );
  }

  const result = useMemo(
    () =>
      simulateTwoWeeks(days, {
        rulePeriod,
        allow8h24,
        hasCompensationAgreement,
        is12x36,
        isWoman,
        activityType,
        salary: Math.max(0, Number(salary) || 0),
        extraHourPct: Math.max(0, Number(extraHourPct) || 50),
        nightExtraPct: Math.max(0, Number(nightExtraPct) || 20),
        nightMode,
      }),
    [
      days,
      rulePeriod,
      allow8h24,
      hasCompensationAgreement,
      is12x36,
      isWoman,
      activityType,
      salary,
      extraHourPct,
      nightExtraPct,
      nightMode,
    ]
  );

  return (
    <div className="space-y-5">
      {/* Cabeçalho e presets */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FlaskConical className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Simulador de 2 semanas</CardTitle>
                <CardDescription>
                  Teste combinações de horários antes de aplicar na equipe e
                  veja horas extras, folgas, custo mensal e alertas legais em
                  tempo real.
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* 6 Presets */}
          <div className="space-y-2">
            <Label>Modelos rápidos</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {PRESET_LIST.map((preset) => {
                const isSelected = activePreset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => applyPreset(preset.key)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all",
                      isSelected
                        ? "border-primary bg-primary text-white shadow-md"
                        : "border-border bg-white text-inovare-deep hover:border-primary/40 hover:bg-primary/5"
                    )}
                  >
                    <p className="font-heading text-sm font-bold leading-tight">
                      {preset.title}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-[11px]",
                        isSelected ? "text-white/80" : "text-muted-foreground"
                      )}
                    >
                      {preset.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opções */}
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sim-period">Regra / Período</Label>
                <NativeSelect
                  id="sim-period"
                  value={rulePeriod}
                  onChange={(e) =>
                    setRulePeriod(e.target.value as RulePeriodKey)
                  }
                  className="h-9 bg-white"
                >
                  <option value="PRE_2026">44h (até 15/12/2026)</option>
                  <option value="TRANSITION_42">42h (16/12/2026)</option>
                  <option value="FINAL_40">40h (16/12/2027)</option>
                </NativeSelect>
              </div>

              <div className="space-y-1">
                <Label htmlFor="sim-activity">Atividade</Label>
                <NativeSelect
                  id="sim-activity"
                  value={activityType}
                  onChange={(e) =>
                    setActivityType(e.target.value as ActivityType)
                  }
                  className="h-9 bg-white"
                >
                  <option value="GERAL">Geral</option>
                  <option value="COMERCIO">Comércio (Lei 10.101)</option>
                </NativeSelect>
              </div>

              <div className="space-y-1">
                <Label htmlFor="sim-salary">Salário base (R$)</Label>
                <Input
                  id="sim-salary"
                  type="number"
                  min={0}
                  step="0.01"
                  value={salary}
                  onChange={(e) => setSalary(Number(e.target.value))}
                  className="h-9 bg-white tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sim-he-pct">Hora extra (%)</Label>
                <Input
                  id="sim-he-pct"
                  type="number"
                  min={0}
                  value={extraHourPct}
                  onChange={(e) => setExtraHourPct(Number(e.target.value))}
                  className="h-9 bg-white tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sim-night-mode">Regra noturna</Label>
                <NativeSelect
                  id="sim-night-mode"
                  value={nightMode}
                  onChange={(e) => setNightMode(e.target.value as NightMode)}
                  className="h-9 bg-white"
                >
                  <option value="URBANO">Urbano (22h–05h)</option>
                  <option value="RURAL_LAVOURA">Rural lavoura (21h–05h)</option>
                  <option value="RURAL_PECUARIA">
                    Rural pecuária (20h–04h)
                  </option>
                </NativeSelect>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium">
                <Checkbox
                  checked={allow8h24}
                  onCheckedChange={(c) => setAllow8h24(c === true)}
                />
                Permitir 8h24/dia
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium">
                <Checkbox
                  checked={hasCompensationAgreement}
                  onCheckedChange={(c) =>
                    setHasCompensationAgreement(c === true)
                  }
                />
                Acordo de compensação
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium">
                <Checkbox
                  checked={is12x36}
                  onCheckedChange={(c) => setIs12x36(c === true)}
                />
                Escala 12×36
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium">
                <Checkbox
                  checked={isWoman}
                  onCheckedChange={(c) => setIsWoman(c === true)}
                />
                Mulher (CLT 386)
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cards de resultado */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {result.weeks.map((week, idx) => {
          const over = week.overtimeMinutes > 0;
          return (
            <motion.div
              key={week.week}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className={cn(
                "rounded-xl border bg-white p-5 shadow-sm space-y-2",
                over ? "border-amber-300" : "border-border"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-inovare-slate">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  Semana {week.week}
                </span>
                <Badge variant={over ? "warning" : "success"}>
                  {over ? "Hora extra" : "Dentro do limite"}
                </Badge>
              </div>
              <p className="font-heading text-3xl font-extrabold tabular-nums text-inovare-deep">
                {formatMinutes(week.workedMinutes)}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                <span>Limite: {formatMinutes(week.limitMinutes)}</span>
                <span>Folgas: {week.restDays}</span>
                {week.overtimeMinutes > 0 && (
                  <span className="font-semibold text-[#b85a00]">
                    +{formatMinutes(week.overtimeMinutes)} extras
                  </span>
                )}
                {week.nightMinutes > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-violet-700">
                    <Moon className="h-3 w-3" />
                    {formatMinutes(week.nightMinutes)}
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="rounded-xl border border-primary/25 inovare-gradient p-5 text-white shadow-sm space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-white/80">
              <DollarSign className="h-4 w-4 text-[#FE7001]" />
              Custo extra mensal est.
            </span>
            <Badge className="bg-[#E4770C] text-white border-transparent">
              Projeção 4 sem
            </Badge>
          </div>
          <p className="font-heading text-3xl font-extrabold tabular-nums">
            {formatBRL(result.estimatedMonthlyExtraCost)}
          </p>
          <p className="text-xs text-white/80 tabular-nums">
            Nas 2 semanas: {formatMinutes(result.totalOvertimeMinutes)} extras ·{" "}
            {formatMinutes(result.totalNightMinutes)} noturnas
          </p>
        </motion.div>
      </div>

      {/* Alertas em tempo real */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Diagnóstico legal instantâneo</CardTitle>
        </CardHeader>
        <CardContent>
          {result.alerts.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold">Simulação 100% em conformidade!</p>
                <p className="text-xs opacity-90">
                  Os 14 dias respeitam limites diários, semanais, descansos e
                  interjornada para os parâmetros selecionados.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.alerts.map((alert) => {
                const isErr = alert.severity === "error";
                const isWarn = alert.severity === "warning";
                const Icon = isErr
                  ? AlertCircle
                  : isWarn
                    ? AlertTriangle
                    : Info;
                return (
                  <div
                    key={alert.id}
                    className={cn(
                      "rounded-xl border p-3.5 text-sm space-y-1",
                      isErr
                        ? "border-red-200 bg-red-50/70 text-red-900"
                        : isWarn
                          ? "border-amber-200 bg-amber-50/70 text-amber-900"
                          : "border-sky-200 bg-sky-50/70 text-sky-900"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold leading-snug">{alert.title}</p>
                        <p className="text-xs opacity-90 leading-relaxed mt-0.5">
                          {alert.message}
                        </p>
                        <p className="text-[11px] font-medium opacity-80 mt-1">
                          Base legal: {alert.legalBasis}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabela editável dos 14 dias */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle>Edição dos 14 dias</CardTitle>
          <CardDescription>
            Altere horários, intervalos ou marque folgas diretamente abaixo.
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-border bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold">Semana</th>
                <th className="px-3 py-2.5 text-left font-semibold">Dia</th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Trabalha?
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Entrada
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">Saída</th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Intervalo (min)
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Líquido
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Noturno
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {days.map((day, idx) => {
                const metrics = day.working
                  ? calculateShiftMetrics(
                      day.startTime,
                      day.endTime,
                      day.breakMinutes
                    )
                  : null;
                const isSunday = day.dayLabel.toLowerCase().startsWith("dom");
                return (
                  <tr
                    key={day.dayIndex}
                    className={cn(
                      "transition-colors",
                      idx === 7 && "border-t-2 border-primary/25",
                      !day.working
                        ? "bg-emerald-50/40"
                        : isSunday
                          ? "bg-amber-50/30"
                          : "hover:bg-muted/20"
                    )}
                  >
                    <td className="px-3 py-2">
                      <Badge
                        variant={day.week === 1 ? "navySoft" : "orangeSoft"}
                        className="text-[11px]"
                      >
                        Sem {day.week}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 font-semibold text-inovare-deep">
                      {day.dayLabel}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <Checkbox
                        checked={day.working}
                        onCheckedChange={(c) =>
                          updateDay(idx, { working: c === true })
                        }
                      />
                    </td>
                    <td className="px-3 py-1.5 text-center">
                      <Input
                        type="time"
                        disabled={!day.working}
                        value={day.startTime}
                        onChange={(e) =>
                          updateDay(idx, { startTime: e.target.value })
                        }
                        className="h-8 w-[104px] mx-auto text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-center">
                      <Input
                        type="time"
                        disabled={!day.working}
                        value={day.endTime}
                        onChange={(e) =>
                          updateDay(idx, { endTime: e.target.value })
                        }
                        className="h-8 w-[104px] mx-auto text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-center">
                      <Input
                        type="number"
                        min={0}
                        max={240}
                        disabled={!day.working}
                        value={day.breakMinutes}
                        onChange={(e) =>
                          updateDay(idx, {
                            breakMinutes: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="h-8 w-[74px] mx-auto text-xs text-center tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2 text-center font-semibold tabular-nums text-primary">
                      {metrics ? (
                        formatMinutes(metrics.workedMinutes)
                      ) : (
                        <span className="text-emerald-700 font-medium">
                          Folga
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center text-xs tabular-nums text-violet-700">
                      {metrics && metrics.nightClockMinutes > 0
                        ? formatMinutes(metrics.nightClockMinutes)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
