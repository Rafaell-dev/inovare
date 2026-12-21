"use client";

import { useMemo, useState } from "react";
import {
  Printer,
  Eraser,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  MousePointerClick,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  calculateEmployeeMonthSummary,
  formatMinutes,
  getHolidaysForMonth,
} from "@/core/labor-rules";
import {
  cn,
  formatBRL,
  getMonthDays,
  getUTCDayOfWeek,
  getWeekdayShort,
} from "@/lib/utils";
import type {
  CompanyDTO,
  EmployeeDTO,
  EmployeeMonthSummary,
  MonthConfigDTO,
  ScheduleEntryDTO,
  ScheduleEntryType,
  ShiftDTO,
} from "@/types/domain";

export type BrushMode =
  | { kind: "SHIFT"; shiftId: string; code: string; label: string }
  | { kind: "OFF"; label: string }
  | { kind: "HOLIDAY_OFF"; label: string }
  | { kind: "VACATION"; label: string }
  | { kind: "LEAVE"; label: string }
  | { kind: "ERASE"; label: string };

interface MonthGridProps {
  company: CompanyDTO;
  yearMonth: string;
  monthConfig: MonthConfigDTO;
  shifts: ShiftDTO[];
  employees: EmployeeDTO[];
  entries: ScheduleEntryDTO[];
  prevEntries: ScheduleEntryDTO[];
  onPaintCell: (employeeId: string, date: string, brush: BrushMode) => void;
  onToggleHoliday: (date: string, isCurrentlyHoliday: boolean) => void;
  onPrintMap: () => void;
  onPrintAllEmployees: () => void;
  onSelectEmployeeDetail: (employeeId: string) => void;
}

const FIXED_BRUSHES: BrushMode[] = [
  { kind: "OFF", label: "Folga" },
  { kind: "HOLIDAY_OFF", label: "Feriado" },
  { kind: "VACATION", label: "Férias" },
  { kind: "LEAVE", label: "Afast." },
  { kind: "ERASE", label: "Apagar" },
];

function getCellDisplay(
  entry: ScheduleEntryDTO | undefined,
  shiftMap: Map<string, ShiftDTO>
): { text: string; className: string; title: string } {
  if (!entry) {
    return {
      text: "",
      className: "bg-white hover:bg-primary/5 text-muted-foreground",
      title: "Clique para marcar",
    };
  }

  switch (entry.type) {
    case "WORK": {
      const shift = entry.shiftId ? shiftMap.get(entry.shiftId) : undefined;
      const code = shift?.code ?? "T";
      const start = entry.customStart ?? shift?.startTime ?? "";
      const end = entry.customEnd ?? shift?.endTime ?? "";
      return {
        text: code,
        className:
          "bg-[#E8F0FB] text-[#0D3B77] font-bold hover:bg-[#D5E4F7] border-[#C6DAEF]",
        title: `${shift?.name ?? "Turno"} ${start}–${end}${entry.customStart || entry.customEnd ? " (ajustado)" : ""}`,
      };
    }
    case "OFF":
      return {
        text: "F",
        className:
          "bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 border-emerald-200",
        title: "Folga semanal",
      };
    case "HOLIDAY_OFF":
      return {
        text: "FR",
        className:
          "bg-amber-50 text-amber-800 font-bold hover:bg-amber-100 border-amber-200",
        title: "Folga de feriado",
      };
    case "VACATION":
      return {
        text: "FÉ",
        className:
          "bg-sky-50 text-sky-700 font-bold hover:bg-sky-100 border-sky-200",
        title: "Férias",
      };
    case "LEAVE":
      return {
        text: "AF",
        className:
          "bg-violet-50 text-violet-700 font-bold hover:bg-violet-100 border-violet-200",
        title: "Afastamento / Licença",
      };
  }
}

export function MonthGrid({
  company,
  yearMonth,
  monthConfig,
  shifts,
  employees,
  entries,
  prevEntries,
  onPaintCell,
  onToggleHoliday,
  onPrintMap,
  onPrintAllEmployees,
  onSelectEmployeeDetail,
}: MonthGridProps) {
  const [selectedBrush, setSelectedBrush] = useState<BrushMode>(() =>
    shifts[0]
      ? {
          kind: "SHIFT",
          shiftId: shifts[0].id,
          code: shifts[0].code,
          label: shifts[0].name,
        }
      : { kind: "OFF", label: "Folga" }
  );

  // Garante que o pincel continue válido se um turno for excluído
  const activeBrush = useMemo<BrushMode>(() => {
    if (
      selectedBrush.kind === "SHIFT" &&
      !shifts.some((s) => s.id === selectedBrush.shiftId)
    ) {
      return shifts[0]
        ? {
            kind: "SHIFT",
            shiftId: shifts[0].id,
            code: shifts[0].code,
            label: shifts[0].name,
          }
        : { kind: "OFF", label: "Folga" };
    }
    return selectedBrush;
  }, [selectedBrush, shifts]);

  const days = useMemo(() => getMonthDays(yearMonth), [yearMonth]);
  const shiftMap = useMemo(
    () => new Map(shifts.map((s) => [s.id, s])),
    [shifts]
  );

  const holidays = useMemo(
    () =>
      getHolidaysForMonth(
        yearMonth,
        monthConfig.customHolidays,
        monthConfig.removedHolidays
      ),
    [yearMonth, monthConfig.customHolidays, monthConfig.removedHolidays]
  );
  const holidayMap = useMemo(
    () => new Map(holidays.map((h) => [h.date, h])),
    [holidays]
  );

  const entryMap = useMemo(() => {
    const map = new Map<string, ScheduleEntryDTO>();
    for (const e of entries) {
      map.set(`${e.employeeId}::${e.date}`, e);
    }
    return map;
  }, [entries]);

  const summaries = useMemo(() => {
    const map = new Map<string, EmployeeMonthSummary>();
    for (const emp of employees) {
      const empEntries = entries.filter((e) => e.employeeId === emp.id);
      const empPrev = prevEntries.filter((e) => e.employeeId === emp.id);
      map.set(
        emp.id,
        calculateEmployeeMonthSummary(
          emp,
          empEntries,
          empPrev,
          shifts,
          monthConfig,
          company
        )
      );
    }
    return map;
  }, [employees, company, yearMonth, monthConfig, shifts, entries, prevEntries]);

  const teamTotals = useMemo(() => {
    let worked = 0;
    let off = 0;
    let overtime = 0;
    let night = 0;
    let cost = 0;
    let errors = 0;
    let warnings = 0;

    for (const s of summaries.values()) {
      worked += s.totalWorkedMinutes;
      off += s.totalOffDays + s.totalHolidayOffDays;
      overtime += s.totalOvertimeMinutes;
      night += s.totalNightMinutes;
      cost += s.totalExtraCost;
      errors += s.alerts.filter((a) => a.severity === "error").length;
      warnings += s.alerts.filter((a) => a.severity === "warning").length;
    }

    return { worked, off, overtime, night, cost, errors, warnings };
  }, [summaries]);

  if (employees.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-2">
          <Users className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="font-heading text-lg font-bold text-inovare-deep">
            Cadastre funcionários para montar a escala
          </p>
          <p className="text-sm text-muted-foreground">
            Vá até a sub-aba <strong>Turnos e funcionários</strong> para
            adicionar sua equipe e retornar aqui.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra de pincel + ações de impressão */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-inovare-slate">
                <MousePointerClick className="h-3.5 w-3.5 text-primary" />
                Ferramenta de marcação rápida (selecione e clique nas células)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {shifts.map((shift) => {
                  const isActive =
                    activeBrush.kind === "SHIFT" &&
                    activeBrush.shiftId === shift.id;
                  return (
                    <button
                      key={shift.id}
                      type="button"
                      onClick={() =>
                        setSelectedBrush({
                          kind: "SHIFT",
                          shiftId: shift.id,
                          code: shift.code,
                          label: shift.name,
                        })
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all",
                        isActive
                          ? "border-primary bg-primary text-white shadow-sm ring-2 ring-primary/25"
                          : "border-[#C6DAEF] bg-[#E8F0FB] text-[#0D3B77] hover:bg-[#D5E4F7]"
                      )}
                      title={`${shift.name}: ${shift.startTime}–${shift.endTime}`}
                    >
                      <span className="font-extrabold">{shift.code}</span>
                      <span className="opacity-85 hidden sm:inline">
                        {shift.name}
                      </span>
                    </button>
                  );
                })}

                <div className="mx-0.5 h-5 w-px bg-border" />

                {FIXED_BRUSHES.map((brush) => {
                  const isActive = activeBrush.kind === brush.kind;
                  const palette: Record<
                    Exclude<ScheduleEntryType, "WORK"> | "ERASE",
                    string
                  > = {
                    OFF: isActive
                      ? "bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                    HOLIDAY_OFF: isActive
                      ? "bg-amber-600 text-white border-amber-600 ring-2 ring-amber-200"
                      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100",
                    VACATION: isActive
                      ? "bg-sky-600 text-white border-sky-600 ring-2 ring-sky-200"
                      : "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100",
                    LEAVE: isActive
                      ? "bg-violet-600 text-white border-violet-600 ring-2 ring-violet-200"
                      : "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100",
                    ERASE: isActive
                      ? "bg-slate-700 text-white border-slate-700 ring-2 ring-slate-200"
                      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200",
                  };
                  const key = brush.kind as Exclude<ScheduleEntryType, "WORK"> | "ERASE";
                  const shortCode =
                    brush.kind === "OFF"
                      ? "F"
                      : brush.kind === "HOLIDAY_OFF"
                        ? "FR"
                        : brush.kind === "VACATION"
                          ? "FÉ"
                          : brush.kind === "LEAVE"
                            ? "AF"
                            : "";
                  return (
                    <button
                      key={brush.kind}
                      type="button"
                      onClick={() => setSelectedBrush(brush)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all",
                        palette[key]
                      )}
                    >
                      {brush.kind === "ERASE" ? (
                        <Eraser className="h-3.5 w-3.5" />
                      ) : (
                        <span className="font-extrabold">{shortCode}</span>
                      )}
                      <span>{brush.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button size="sm" variant="outline" onClick={onPrintMap}>
                <Printer className="h-3.5 w-3.5" />
                Imprimir mapa do mês
              </Button>
              <Button size="sm" variant="default" onClick={onPrintAllEmployees}>
                <Printer className="h-3.5 w-3.5" />
                Escala individual de todos
              </Button>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Dica: clique no <strong>número do dia</strong> no cabeçalho para
            alternar feriado municipal/facultativo. Feriados nacionais já vêm
            destacados em laranja/âmbar.
          </p>
        </CardContent>
      </Card>

      {/* Grade mensal clicável */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-slate-600 border-b border-border bg-muted/30 sm:hidden">
          <span>Deslize a grade para ver todos os dias</span>
          <span className="font-semibold text-primary">Arraste →</span>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-inovare-deep text-white">
                <th className="sticky left-0 z-20 min-w-[140px] max-w-[148px] border-r border-white/15 bg-inovare-deep px-2.5 py-2 text-left font-heading font-bold">
                  Funcionário
                </th>
                {days.map((date) => {
                  const dayNum = date.slice(8, 10);
                  const dow = getUTCDayOfWeek(date);
                  const isSunday = dow === 0;
                  const isSaturday = dow === 6;
                  const holiday = holidayMap.get(date);
                  return (
                    <th
                      key={date}
                      className={cn(
                        "min-w-[26px] border-r border-white/10 p-0 text-center transition-colors",
                        holiday
                          ? "bg-[#B85A00] text-white"
                          : isSunday
                            ? "bg-[#0D3B77] text-amber-200"
                            : isSaturday
                              ? "bg-[#0b2f5e] text-white/90"
                              : "bg-inovare-deep text-white"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleHoliday(date, !!holiday)}
                        title={
                          holiday
                            ? `${holiday.name} (${holiday.scope === "NACIONAL" ? "Nacional" : "Local"}) — clique para remover`
                            : "Clique para marcar como feriado"
                        }
                        className="flex w-full flex-col items-center justify-center py-1.5 hover:bg-white/15 transition-colors"
                      >
                        <span className="font-bold tabular-nums leading-none">
                          {dayNum}
                        </span>
                        <span className="mt-0.5 text-[9px] uppercase opacity-80 leading-none">
                          {getWeekdayShort(date).slice(0, 1)}
                        </span>
                      </button>
                    </th>
                  );
                })}
                <th className="min-w-[52px] border-l border-white/20 bg-inovare-deep px-1.5 py-2 text-center font-semibold">
                  Horas
                </th>
                <th className="min-w-[42px] border-l border-white/10 bg-inovare-deep px-1.5 py-2 text-center font-semibold">
                  Folgas
                </th>
                <th className="min-w-[50px] border-l border-white/10 bg-inovare-deep px-1.5 py-2 text-center font-semibold">
                  Alertas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {employees.map((emp) => {
                const summary = summaries.get(emp.id);
                const errCount =
                  summary?.alerts.filter((a) => a.severity === "error")
                    .length ?? 0;
                const warnCount =
                  summary?.alerts.filter((a) => a.severity === "warning")
                    .length ?? 0;
                return (
                  <tr
                    key={emp.id}
                    className="group hover:bg-muted/20 transition-colors"
                  >
                    <td className="sticky left-0 z-10 border-r border-border bg-white px-2.5 py-1.5 group-hover:bg-[#F8FAFC]">
                      <button
                        type="button"
                        onClick={() => onSelectEmployeeDetail(emp.id)}
                        className="text-left w-full"
                        title="Abrir detalhe individual deste funcionário"
                      >
                        <div className="font-semibold text-inovare-deep hover:text-primary truncate max-w-[132px]">
                          {emp.name}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate max-w-[132px]">
                          {emp.role || "Sem cargo"}
                          {emp.isWoman ? " · Mulher" : ""}
                        </div>
                      </button>
                    </td>

                    {days.map((date) => {
                      const entry = entryMap.get(`${emp.id}::${date}`);
                      const holiday = holidayMap.get(date);
                      const isSunday = getUTCDayOfWeek(date) === 0;
                      const cell = getCellDisplay(entry, shiftMap);
                      return (
                        <td
                          key={date}
                          className={cn(
                            "border-r border-border/70 p-0 text-center",
                            !entry && holiday
                              ? "bg-amber-50/60"
                              : !entry && isSunday
                                ? "bg-slate-50"
                                : ""
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => onPaintCell(emp.id, date, activeBrush)}
                            title={
                              holiday
                                ? `${holiday.name} — ${cell.title}`
                                : cell.title
                            }
                            className={cn(
                              "flex h-9 w-full min-w-[26px] items-center justify-center text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                              entry ? cell.className : "hover:bg-primary/10"
                            )}
                          >
                            {cell.text}
                          </button>
                        </td>
                      );
                    })}

                    <td className="border-l border-border bg-muted/30 px-2 py-1.5 text-center font-semibold tabular-nums text-inovare-deep">
                      {summary ? formatMinutes(summary.totalWorkedMinutes) : "0h00"}
                    </td>
                    <td className="border-l border-border/70 bg-muted/30 px-2 py-1.5 text-center font-semibold tabular-nums text-emerald-700">
                      {summary
                        ? summary.totalOffDays + summary.totalHolidayOffDays
                        : 0}
                    </td>
                    <td className="border-l border-border/70 bg-muted/30 px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => onSelectEmployeeDetail(emp.id)}
                        className="inline-flex items-center justify-center"
                        title="Ver detalhes e alertas deste colaborador"
                      >
                        {errCount > 0 ? (
                          <Badge variant="destructive" className="px-1.5 py-0 text-[10px] tabular-nums">
                            {errCount + warnCount}
                          </Badge>
                        ) : warnCount > 0 ? (
                          <Badge variant="warning" className="px-1.5 py-0 text-[10px] tabular-nums">
                            {warnCount}
                          </Badge>
                        ) : (
                          <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                            ok
                          </Badge>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Resumo da equipe no mês */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Resumo da equipe no mês</CardTitle>
          <CardDescription>
            Totais de horas, folgas, horas a mais, noturno, estimativa de custo
            (incluindo reflexo DSR 1/6) e pontos de atenção.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-border bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Colaborador
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Horas
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Folgas
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Horas a mais
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Noturnas
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Custo extra est.
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Pontos de atenção
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {employees.map((emp) => {
                  const s = summaries.get(emp.id);
                  if (!s) return null;
                  const errs = s.alerts.filter((a) => a.severity === "error");
                  const warns = s.alerts.filter((a) => a.severity === "warning");
                  const infos = s.alerts.filter((a) => a.severity === "info");
                  return (
                    <tr
                      key={emp.id}
                      onClick={() => onSelectEmployeeDetail(emp.id)}
                      className="cursor-pointer hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-inovare-deep">
                          {emp.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {emp.role || "Sem cargo"}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums font-medium">
                        {formatMinutes(s.totalWorkedMinutes)}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-emerald-700 font-semibold">
                        {s.totalOffDays + s.totalHolidayOffDays}
                      </td>
                      <td
                        className={cn(
                          "px-3 py-2.5 text-center tabular-nums font-semibold",
                          s.totalOvertimeMinutes > 0
                            ? "text-[#9A4A00]"
                            : "text-slate-600"
                        )}
                      >
                        {formatMinutes(s.totalOvertimeMinutes)}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-violet-700">
                        {formatMinutes(s.totalNightMinutes)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-inovare-deep">
                        {formatBRL(s.totalExtraCost)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {errs.length === 0 && warns.length === 0 && (
                            <Badge variant="success" className="text-[11px]">
                              <CheckCircle2 className="h-3 w-3" />
                              Conforme
                            </Badge>
                          )}
                          {errs.length > 0 && (
                            <Badge variant="destructive" className="text-[11px]">
                              <AlertCircle className="h-3 w-3" />
                              {errs.length}{" "}
                              {errs.length === 1 ? "irregularidade" : "irregularidades"}
                            </Badge>
                          )}
                          {warns.length > 0 && (
                            <Badge variant="warning" className="text-[11px]">
                              <AlertTriangle className="h-3 w-3" />
                              {warns.length}{" "}
                              {warns.length === 1 ? "atenção" : "atenções"}
                            </Badge>
                          )}
                          {infos.length > 0 && (
                            <Badge variant="info" className="text-[11px]">
                              <Info className="h-3 w-3" />
                              {infos.length} info
                            </Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-primary/20 bg-[#F1F5F9] font-bold text-inovare-deep">
                <tr>
                  <td className="px-4 py-3 font-heading">Total da equipe</td>
                  <td className="px-3 py-3 text-center tabular-nums">
                    {formatMinutes(teamTotals.worked)}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-emerald-700">
                    {teamTotals.off}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-[#9A4A00]">
                    {formatMinutes(teamTotals.overtime)}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-violet-700">
                    {formatMinutes(teamTotals.night)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-primary">
                    {formatBRL(teamTotals.cost)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {teamTotals.errors === 0 && teamTotals.warnings === 0 ? (
                        <Badge variant="success" className="text-[11px]">
                          Equipe 100% ok
                        </Badge>
                      ) : (
                        <>
                          {teamTotals.errors > 0 && (
                            <Badge variant="destructive" className="text-[11px]">
                              {teamTotals.errors} irreg.
                            </Badge>
                          )}
                          {teamTotals.warnings > 0 && (
                            <Badge variant="warning" className="text-[11px]">
                              {teamTotals.warnings} atenção
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
