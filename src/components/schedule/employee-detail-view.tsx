"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  User,
  Printer,
  Wand2,
  Clock,
  DollarSign,
  CalendarOff,
  AlertCircle,
  AlertTriangle,
  Info,
  CheckCircle2,
  Moon,
  RotateCcw,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  calculateEmployeeMonthSummary,
  calculateShiftMetrics,
  formatMinutes,
  getHolidaysForMonth,
} from "@/core/labor-rules";
import {
  cn,
  formatBRL,
  formatDayMonthBR,
  getMonthDays,
  getUTCDayOfWeek,
  getWeekdayShort,
} from "@/lib/utils";
import { REGIME_LABELS } from "./employees-manager";
import type {
  CompanyDTO,
  EmployeeDTO,
  EmployeePatternMode,
  MonthConfigDTO,
  ScheduleEntryDTO,
  ScheduleEntryType,
  ShiftDTO,
} from "@/types/domain";

interface EmployeeDetailViewProps {
  company: CompanyDTO;
  yearMonth: string;
  monthConfig: MonthConfigDTO;
  shifts: ShiftDTO[];
  employees: EmployeeDTO[];
  selectedEmployeeId: string | null;
  onSelectEmployee: (employeeId: string) => void;
  entries: ScheduleEntryDTO[];
  prevEntries: ScheduleEntryDTO[];
  onSaveEntry: (entry: ScheduleEntryDTO) => void;
  onDeleteEntry: (employeeId: string, date: string) => void;
  onApplyPattern: (
    employeeId: string,
    pattern: EmployeePatternMode,
    startDay: number
  ) => Promise<void>;
  onPrintOneEmployee: (employeeId: string) => void;
}

const PATTERN_OPTIONS: Array<{ value: EmployeePatternMode; label: string }> = [
  { value: "5x2_SEG_SEX", label: "5×2 (Segunda a Sexta · folga sáb/dom)" },
  { value: "5x2_SEG_DOM_ROT", label: "5×2 Rotativa (2 folgas/sem · Seg–Dom)" },
  { value: "6x1_DOM", label: "6×1 (Folga fixa aos domingos)" },
  { value: "12x36", label: "12×36 (Dia sim, dia não)" },
];

export function EmployeeDetailView({
  company,
  yearMonth,
  monthConfig,
  shifts,
  employees,
  selectedEmployeeId,
  onSelectEmployee,
  entries,
  prevEntries,
  onSaveEntry,
  onDeleteEntry,
  onApplyPattern,
  onPrintOneEmployee,
}: EmployeeDetailViewProps) {
  const [pattern, setPattern] = useState<EmployeePatternMode>("5x2_SEG_SEX");
  const [startDay, setStartDay] = useState<number>(1);
  const [applying, setApplying] = useState(false);

  const employee = useMemo(
    () =>
      employees.find((e) => e.id === selectedEmployeeId) ?? employees[0] ?? null,
    [employees, selectedEmployeeId]
  );

  const days = useMemo(() => getMonthDays(yearMonth), [yearMonth]);
  const shiftMap = useMemo(
    () => new Map(shifts.map((s) => [s.id, s])),
    [shifts]
  );
  const holidayMap = useMemo(() => {
    const list = getHolidaysForMonth(
      yearMonth,
      monthConfig.customHolidays,
      monthConfig.removedHolidays
    );
    return new Map(list.map((h) => [h.date, h]));
  }, [yearMonth, monthConfig.customHolidays, monthConfig.removedHolidays]);

  const empEntries = useMemo(
    () =>
      employee ? entries.filter((e) => e.employeeId === employee.id) : [],
    [entries, employee]
  );

  const empPrevEntries = useMemo(
    () =>
      employee ? prevEntries.filter((e) => e.employeeId === employee.id) : [],
    [prevEntries, employee]
  );

  const entryMap = useMemo(
    () => new Map(empEntries.map((e) => [e.date, e])),
    [empEntries]
  );

  const summary = useMemo(() => {
    if (!employee) return null;
    return calculateEmployeeMonthSummary(
      employee,
      empEntries,
      empPrevEntries,
      shifts,
      monthConfig,
      company
    );
  }, [employee, company, monthConfig, shifts, empEntries, empPrevEntries]);

  async function handleApply() {
    if (!employee) return;
    setApplying(true);
    try {
      await onApplyPattern(
        employee.id,
        pattern,
        Math.max(1, Math.min(days.length, Number(startDay) || 1))
      );
    } finally {
      setApplying(false);
    }
  }

  function handleDayTypeChange(date: string, rawType: string) {
    if (!employee) return;
    if (rawType === "EMPTY") {
      onDeleteEntry(employee.id, date);
      return;
    }

    const existing = entryMap.get(date);
    if (rawType.startsWith("SHIFT:")) {
      const shiftId = rawType.slice(6);
      onSaveEntry({
        employeeId: employee.id,
        date,
        type: "WORK",
        shiftId,
        customStart: null,
        customEnd: null,
        customBreak: null,
      });
      return;
    }

    const entryType = rawType as Exclude<ScheduleEntryType, "WORK">;
    onSaveEntry({
      employeeId: employee.id,
      date,
      type: entryType,
      shiftId: null,
      customStart: null,
      customEnd: null,
      customBreak: existing?.customBreak ?? null,
    });
  }

  function handleOverrideChange(
    entry: ScheduleEntryDTO,
    field: "customStart" | "customEnd" | "customBreak",
    value: string
  ) {
    if (field === "customBreak") {
      const parsed = value === "" ? null : Math.max(0, Number(value) || 0);
      onSaveEntry({ ...entry, customBreak: parsed });
      return;
    }
    onSaveEntry({ ...entry, [field]: value || null });
  }

  if (!employee || !summary) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-2">
          <User className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="font-heading text-lg font-bold text-inovare-deep">
            Nenhum funcionário selecionado
          </p>
          <p className="text-sm text-muted-foreground">
            Cadastre funcionários na sub-aba <strong>Turnos e funcionários</strong>.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho + preenchimento rápido */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1 min-w-[240px]">
                <Label htmlFor="detail-emp-select">Funcionário</Label>
                <NativeSelect
                  id="detail-emp-select"
                  value={employee.id}
                  onChange={(e) => onSelectEmployee(e.target.value)}
                  className="h-9 font-semibold text-inovare-deep"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} {e.role ? `— ${e.role}` : ""}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <Badge variant="navySoft">
                  {REGIME_LABELS[employee.regime].short}
                </Badge>
                {employee.isWoman && (
                  <Badge variant="orangeSoft">Mulher · CLT 386</Badge>
                )}
                <Badge variant="outline" className="tabular-nums">
                  {formatBRL(employee.salary)}
                </Badge>
              </div>
            </div>

            <Button
              size="sm"
              variant="default"
              onClick={() => onPrintOneEmployee(employee.id)}
            >
              <Printer className="h-4 w-4" />
              Imprimir escala deste funcionário
            </Button>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6 space-y-1">
                <Label htmlFor="pattern-select">
                  Preenchimento rápido por padrão
                </Label>
                <NativeSelect
                  id="pattern-select"
                  value={pattern}
                  onChange={(e) =>
                    setPattern(e.target.value as EmployeePatternMode)
                  }
                  className="h-9 bg-white"
                >
                  {PATTERN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="sm:col-span-3 space-y-1">
                <Label htmlFor="pattern-start-day">A partir do dia</Label>
                <Input
                  id="pattern-start-day"
                  type="number"
                  min={1}
                  max={days.length}
                  value={startDay}
                  onChange={(e) => setStartDay(Number(e.target.value))}
                  className="h-9 bg-white tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-9 w-full"
                  onClick={handleApply}
                  disabled={applying}
                >
                  <Wand2 className="h-4 w-4" />
                  {applying ? "Aplicando..." : "Aplicar padrão"}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-inovare-slate">
            Horas no mês
            <Clock className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
            {formatMinutes(summary.totalWorkedMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            Extras: {formatMinutes(summary.totalOvertimeMinutes)}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="rounded-xl border border-border bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-inovare-slate">
            Folgas / Feriados
            <CalendarOff className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-emerald-700">
            {summary.totalOffDays + summary.totalHolidayOffDays}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {summary.totalOffDays} semanais · {summary.totalHolidayOffDays} feriados
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="rounded-xl border border-border bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-inovare-slate">
            Horas noturnas
            <Moon className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-violet-700">
            {formatMinutes(summary.totalNightMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            Adic. est.: {formatBRL(summary.nightCost)}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 to-secondary/5 p-4 shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-primary">
            Custo extra est.
            <DollarSign className="h-4 w-4 text-[#E4770C]" />
          </div>
          <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-inovare-deep">
            {formatBRL(summary.totalExtraCost)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            HE {formatBRL(summary.overtimeCost)} + DSR {formatBRL(summary.dsrReflexCost)}
          </p>
        </motion.div>
      </div>

      {/* Alertas detalhados */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Alertas e conformidade legal</CardTitle>
          <CardDescription>
            Análise automática de limite diário, semanal, folgas, interjornada
            11h/35h, domingo da mulher (CLT 386) e comércio (Lei 10.101/2000).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {summary.alerts.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold">Escala em conformidade</p>
                <p className="text-xs opacity-90">
                  Nenhuma irregularidade ou ponto de atenção detectado neste mês
                  para {employee.name}.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.alerts.map((alert) => {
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
                      "rounded-xl border p-3.5 space-y-1.5",
                      isErr
                        ? "border-red-200 bg-red-50/70 text-red-900"
                        : isWarn
                          ? "border-amber-200 bg-amber-50/70 text-amber-900"
                          : "border-sky-200 bg-sky-50/70 text-sky-900"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <div className="space-y-1 flex-1">
                        <p className="text-sm font-bold leading-snug">
                          {alert.title}
                        </p>
                        <p className="text-xs leading-relaxed opacity-90">
                          {alert.message}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {alert.dates.length > 0 && (
                            <span className="rounded bg-white/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                              Datas: {alert.dates.join(", ")}
                            </span>
                          )}
                          <span className="rounded bg-white/75 px-1.5 py-0.5 text-[10px] font-medium">
                            {alert.legalBasis}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabela dia-a-dia */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle>Agenda dia a dia</CardTitle>
          <CardDescription>
            Ajuste o turno ou sobrescreva entrada, saída e intervalo apenas para
            um dia específico sem alterar o turno padrão.
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-border bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold">Dia</th>
                <th className="px-3 py-2.5 text-left font-semibold">
                  Marcação / Turno
                </th>
                <th className="px-2 py-2.5 text-center font-semibold">
                  Entrada
                </th>
                <th className="px-2 py-2.5 text-center font-semibold">Saída</th>
                <th className="px-2 py-2.5 text-center font-semibold">
                  Intervalo (min)
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Líquido
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Noturno
                </th>
                <th className="px-3 py-2.5 text-right font-semibold">Ajuste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {days.map((date) => {
                const entry = entryMap.get(date);
                const dow = getUTCDayOfWeek(date);
                const isSun = dow === 0;
                const holiday = holidayMap.get(date);
                const shift =
                  entry?.shiftId ? shiftMap.get(entry.shiftId) : undefined;

                const start = entry?.customStart ?? shift?.startTime ?? "";
                const end = entry?.customEnd ?? shift?.endTime ?? "";
                const brk = entry?.customBreak ?? shift?.breakMinutes ?? 0;

                const metrics =
                  entry?.type === "WORK" && start && end
                    ? calculateShiftMetrics(start, end, brk, company.nightMode)
                    : null;

                const selectValue = !entry
                  ? "EMPTY"
                  : entry.type === "WORK" && entry.shiftId
                    ? `SHIFT:${entry.shiftId}`
                    : entry.type;

                const hasOverride =
                  !!entry &&
                  (entry.customStart !== null ||
                    entry.customEnd !== null ||
                    entry.customBreak !== null);

                return (
                  <tr
                    key={date}
                    className={cn(
                      "hover:bg-muted/25 transition-colors",
                      holiday
                        ? "bg-amber-50/40"
                        : isSun
                          ? "bg-slate-50/60"
                          : ""
                    )}
                  >
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums text-inovare-deep">
                          {formatDayMonthBR(date)}
                        </span>
                        <span
                          className={cn(
                            "text-xs uppercase font-medium",
                            isSun
                              ? "text-[#b85a00]"
                              : "text-muted-foreground"
                          )}
                        >
                          {getWeekdayShort(date)}
                        </span>
                        {holiday && (
                          <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                            {holiday.name}
                          </Badge>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-1.5 min-w-[200px]">
                      <NativeSelect
                        value={selectValue}
                        onChange={(e) =>
                          handleDayTypeChange(date, e.target.value)
                        }
                        className="h-8 text-xs"
                      >
                        <option value="EMPTY">— Sem marcação —</option>
                        <optgroup label="Turnos">
                          {shifts.map((s) => (
                            <option key={s.id} value={`SHIFT:${s.id}`}>
                              {s.code} — {s.name} ({s.startTime}–{s.endTime})
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Folgas e ausências">
                          <option value="OFF">F — Folga semanal</option>
                          <option value="HOLIDAY_OFF">
                            FR — Folga de feriado
                          </option>
                          <option value="VACATION">FÉ — Férias</option>
                          <option value="LEAVE">AF — Afastamento</option>
                        </optgroup>
                      </NativeSelect>
                    </td>

                    <td className="px-2 py-1.5 text-center">
                      {entry?.type === "WORK" ? (
                        <Input
                          type="time"
                          value={entry.customStart ?? shift?.startTime ?? ""}
                          onChange={(e) =>
                            handleOverrideChange(
                              entry,
                              "customStart",
                              e.target.value
                            )
                          }
                          className={cn(
                            "h-8 w-[104px] mx-auto text-xs tabular-nums",
                            entry.customStart &&
                              "border-secondary bg-amber-50/50"
                          )}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    <td className="px-2 py-1.5 text-center">
                      {entry?.type === "WORK" ? (
                        <Input
                          type="time"
                          value={entry.customEnd ?? shift?.endTime ?? ""}
                          onChange={(e) =>
                            handleOverrideChange(
                              entry,
                              "customEnd",
                              e.target.value
                            )
                          }
                          className={cn(
                            "h-8 w-[104px] mx-auto text-xs tabular-nums",
                            entry.customEnd && "border-secondary bg-amber-50/50"
                          )}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    <td className="px-2 py-1.5 text-center">
                      {entry?.type === "WORK" ? (
                        <Input
                          type="number"
                          min={0}
                          max={240}
                          value={
                            entry.customBreak ?? shift?.breakMinutes ?? 0
                          }
                          onChange={(e) =>
                            handleOverrideChange(
                              entry,
                              "customBreak",
                              e.target.value
                            )
                          }
                          className={cn(
                            "h-8 w-[74px] mx-auto text-xs text-center tabular-nums",
                            entry.customBreak !== null &&
                              "border-secondary bg-amber-50/50"
                          )}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    <td className="px-3 py-2 text-center font-semibold tabular-nums text-primary">
                      {metrics ? formatMinutes(metrics.workedMinutes) : "—"}
                    </td>

                    <td className="px-3 py-2 text-center text-xs tabular-nums text-violet-700">
                      {metrics && metrics.nightClockMinutes > 0
                        ? formatMinutes(metrics.nightClockMinutes)
                        : "—"}
                    </td>

                    <td className="px-3 py-2 text-right">
                      {hasOverride ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-[#b85a00]"
                          onClick={() =>
                            onSaveEntry({
                              ...entry,
                              customStart: null,
                              customEnd: null,
                              customBreak: null,
                            })
                          }
                          title="Voltar ao horário padrão do turno"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Padrão
                        </Button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {entry?.type === "WORK" ? "Padrão" : ""}
                        </span>
                      )}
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
