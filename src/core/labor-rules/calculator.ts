import type {
  CompanyDTO,
  EmployeeDTO,
  EmployeeMonthSummary,
  HourlyCalculationResult,
  HourlyPeriodRow,
  MonthConfigDTO,
  NightCalculationResult,
  NightMode,
  OvertimeCalculationResult,
  ScheduleEntryDTO,
  ShiftDTO,
  ShiftMetrics,
  WeeklySummary,
} from "@/types/domain";
import { LABOR_CONFIG } from "./config";
import {
  addDaysUTC,
  getMonthDays,
  getWeeksEndingInMonth,
  roundMoney,
} from "./dates";
import {
  getEffectiveDivisorForWeek,
  getEffectiveWeeklyLimitMinutesForWeek,
  getRulePeriodForWeek,
  getRuleSetForPeriod,
} from "./divisors";
import { validateEmployeeMonth } from "./validator";

export type CompanyRuleContext = Pick<
  CompanyDTO,
  "activityType" | "extraHourPct" | "nightExtraPct" | "nightMode"
>;

export interface EntryTiming {
  startTime: string;
  endTime: string;
  breakMinutes: number;
  startMinutes: number;
  endMinutesAdjusted: number;
  crossesMidnight: boolean;
  metrics: ShiftMetrics;
}

export function parseTimeToMinutes(hhmm: string): number {
  if (!hhmm || typeof hhmm !== "string") return 0;
  const parts = hhmm.trim().split(":");
  if (parts.length < 2) return 0;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return Math.max(0, Math.min(24 * 60, Math.round(hours) * 60 + Math.round(minutes)));
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h${String(m).padStart(2, "0")}`;
}

function overlapMinutes(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): number {
  const s = Math.max(startA, startB);
  const e = Math.min(endA, endB);
  return e > s ? e - s : 0;
}

export function calculateShiftMetrics(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  nightMode: NightMode = "URBANO",
): ShiftMetrics {
  const start = parseTimeToMinutes(startTime);
  const rawEnd = parseTimeToMinutes(endTime);
  const crossesMidnight = rawEnd <= start;
  const endAdjusted = crossesMidnight ? rawEnd + 1440 : rawEnd;

  const clockMinutes = Math.max(0, endAdjusted - start);
  const safeBreak = Math.max(0, Math.min(Math.round(breakMinutes || 0), clockMinutes));
  const workedMinutes = Math.max(0, clockMinutes - safeBreak);

  const nightCfg = LABOR_CONFIG.nightShift[nightMode];
  const nightStart = nightCfg.startMinutes; // ex: 22:00 = 1320
  const nightEndNextDay = nightCfg.endMinutes + 1440; // ex: 05:00+24h = 1740

  // Janelas noturnas em três ciclos de 24h para cobrir qualquer turno que cruze meia-noite.
  const nightWindows: ReadonlyArray<[number, number]> = [
    [nightStart - 1440, nightEndNextDay - 1440], // madrugada do dia D: 00:00..end
    [nightStart, nightEndNextDay], // noite do dia D até manhã D+1
    [nightStart + 1440, nightEndNextDay + 1440],
  ];

  let rawNightMinutes = 0;
  for (const [wStart, wEnd] of nightWindows) {
    rawNightMinutes += overlapMinutes(start, endAdjusted, wStart, wEnd);
  }

  // Aloca o intervalo prioritariamente no período diurno fora da janela noturna;
  // em turnos integralmente noturnos (ex.: 22:00–05:00 com 60m), desconta do tempo noturno.
  const dayMinutes = Math.max(0, clockMinutes - rawNightMinutes);
  const breakInsideNight = Math.max(0, safeBreak - dayMinutes);
  const nightClockMinutes = Math.min(
    workedMinutes,
    Math.max(0, rawNightMinutes - breakInsideNight),
  );

  const exactExtraNightMinutes =
    nightClockMinutes * (nightCfg.reductionFactor - 1);
  const nightReducedMinutes =
    nightMode === "URBANO" ? Math.round(exactExtraNightMinutes) : 0;
  const effectiveWorkedMinutes =
    nightMode === "URBANO"
      ? Math.round(workedMinutes + exactExtraNightMinutes)
      : workedMinutes;

  return {
    clockMinutes,
    workedMinutes,
    nightClockMinutes,
    nightReducedMinutes,
    effectiveWorkedMinutes,
    crossesMidnight,
  };
}

export function resolveEntryTiming(
  entry: ScheduleEntryDTO,
  shiftsById: Map<string, ShiftDTO>,
  nightMode: NightMode,
): EntryTiming | null {
  if (entry.type !== "WORK") return null;

  const shift = entry.shiftId ? shiftsById.get(entry.shiftId) : undefined;
  const startTime = entry.customStart ?? shift?.startTime ?? "";
  const endTime = entry.customEnd ?? shift?.endTime ?? "";
  const breakMinutes = entry.customBreak ?? shift?.breakMinutes ?? 0;

  if (!startTime || !endTime) return null;

  const metrics = calculateShiftMetrics(startTime, endTime, breakMinutes, nightMode);
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutesAdjusted = startMinutes + metrics.clockMinutes;

  return {
    startTime,
    endTime,
    breakMinutes,
    startMinutes,
    endMinutesAdjusted,
    crossesMidnight: metrics.crossesMidnight,
    metrics,
  };
}

export function calculateHourlyValues(
  salary: number,
  customDivisor?: number | null,
): HourlyCalculationResult {
  const safeSalary = Number.isFinite(salary) && salary > 0 ? salary : 0;
  const safeCustom =
    customDivisor !== null &&
    customDivisor !== undefined &&
    Number.isFinite(customDivisor) &&
    customDivisor > 0
      ? customDivisor
      : null;

  const rows: HourlyPeriodRow[] = [
    {
      period: "44h (até 15/12/2026)",
      divisor: LABOR_CONFIG.divisors.PRE_2026,
      hourlyRate: safeSalary / LABOR_CONFIG.divisors.PRE_2026,
    },
    {
      period: "42h (16/12/2026 a 15/12/2027)",
      divisor: LABOR_CONFIG.divisors.TRANSITION_42,
      hourlyRate: safeSalary / LABOR_CONFIG.divisors.TRANSITION_42,
    },
    {
      period: "40h (a partir de 16/12/2027)",
      divisor: LABOR_CONFIG.divisors.FINAL_40,
      hourlyRate: safeSalary / LABOR_CONFIG.divisors.FINAL_40,
    },
  ];

  if (
    safeCustom !== null &&
    !rows.some((row) => row.divisor === safeCustom)
  ) {
    rows.push({
      period: `Personalizado (divisor ${safeCustom})`,
      divisor: safeCustom,
      hourlyRate: safeSalary / safeCustom,
    });
  }

  return {
    salary: safeSalary,
    customDivisor: safeCustom,
    rows,
  };
}

export function calculateOvertime(
  salary: number,
  divisor: number,
  extraHours: number,
  extraPct: number,
): OvertimeCalculationResult {
  const safeSalary = Number.isFinite(salary) && salary > 0 ? salary : 0;
  const safeDivisor =
    Number.isFinite(divisor) && divisor > 0
      ? divisor
      : LABOR_CONFIG.divisors.PRE_2026;
  const safeExtraHours =
    Number.isFinite(extraHours) && extraHours > 0 ? extraHours : 0;
  const safePct = Number.isFinite(extraPct) && extraPct >= 0 ? extraPct : 50;

  const hourlyRate = safeSalary / safeDivisor;
  const extraHourlyRate = hourlyRate * (1 + safePct / 100);
  const extraHoursTotal = roundMoney(extraHourlyRate * safeExtraHours);
  const dsrReflex = roundMoney(extraHoursTotal * LABOR_CONFIG.dsrReflexFactor);
  const total = roundMoney(extraHoursTotal + dsrReflex);

  return {
    hourlyRate,
    extraHourlyRate,
    extraHoursTotal,
    dsrReflex,
    total,
  };
}

export function calculateNightPay(
  salary: number,
  divisor: number,
  nightClockHours: number,
  nightPct: number,
  nightMode: NightMode = "URBANO",
): NightCalculationResult {
  const safeSalary = Number.isFinite(salary) && salary > 0 ? salary : 0;
  const safeDivisor =
    Number.isFinite(divisor) && divisor > 0
      ? divisor
      : LABOR_CONFIG.divisors.PRE_2026;
  const safeClockHours =
    Number.isFinite(nightClockHours) && nightClockHours > 0
      ? nightClockHours
      : 0;
  const nightCfg = LABOR_CONFIG.nightShift[nightMode];
  const safePct =
    Number.isFinite(nightPct) && nightPct >= 0 ? nightPct : nightCfg.defaultPct;

  const hourlyRate = safeSalary / safeDivisor;
  const reducedHours = safeClockHours * nightCfg.reductionFactor;
  const nightBonusPerHour = hourlyRate * (safePct / 100);
  const nightTotal = roundMoney(reducedHours * nightBonusPerHour);
  const dsrReflex = roundMoney(nightTotal * LABOR_CONFIG.dsrReflexFactor);
  const total = roundMoney(nightTotal + dsrReflex);

  return {
    hourlyRate,
    clockHours: safeClockHours,
    reducedHours,
    nightBonusPerHour,
    nightTotal,
    dsrReflex,
    total,
  };
}

export function calculateEmployeeMonthSummary(
  employee: EmployeeDTO,
  entries: ScheduleEntryDTO[],
  prevEntries: ScheduleEntryDTO[],
  shifts: ShiftDTO[],
  monthConfig: MonthConfigDTO,
  company: CompanyRuleContext,
): EmployeeMonthSummary {
  const shiftsById = new Map<string, ShiftDTO>(shifts.map((s) => [s.id, s]));
  const entryMap = new Map<string, ScheduleEntryDTO>();

  for (const e of prevEntries) {
    if (e.employeeId === employee.id) {
      entryMap.set(e.date, e);
    }
  }
  for (const e of entries) {
    if (e.employeeId === employee.id) {
      entryMap.set(e.date, e);
    }
  }

  const monthDays = getMonthDays(monthConfig.yearMonth);
  let totalWorkedMinutes = 0;
  let totalOffDays = 0;
  let totalHolidayOffDays = 0;
  let totalVacationDays = 0;
  let totalLeaveDays = 0;
  let totalNightClockMinutes = 0;

  for (const date of monthDays) {
    const entry = entryMap.get(date);
    if (!entry) continue;

    switch (entry.type) {
      case "WORK": {
        const timing = resolveEntryTiming(entry, shiftsById, company.nightMode);
        if (timing) {
          totalWorkedMinutes += timing.metrics.effectiveWorkedMinutes;
          totalNightClockMinutes += timing.metrics.nightClockMinutes;
        }
        break;
      }
      case "OFF":
        totalOffDays += 1;
        break;
      case "HOLIDAY_OFF":
        totalHolidayOffDays += 1;
        break;
      case "VACATION":
        totalVacationDays += 1;
        break;
      case "LEAVE":
        totalLeaveDays += 1;
        break;
    }
  }

  const weeks = getWeeksEndingInMonth(monthConfig.yearMonth);
  const weeklyBreakdown: WeeklySummary[] = [];
  let totalOvertimeMinutes = 0;
  let rawOvertimeCost = 0;

  let specialTotalWorked = 0;
  let specialTotalLimit = 0;
  let specialRefDivisor: number = LABOR_CONFIG.divisors.PRE_2026;

  for (const { weekStart, weekEnd } of weeks) {
    const period = getRulePeriodForWeek(weekStart, monthConfig.ruleMode);
    const ruleSet = getRuleSetForPeriod(period);
    const divisor = getEffectiveDivisorForWeek(
      employee,
      weekStart,
      weekEnd,
      monthConfig.ruleMode,
    );
    const limitMinutes = getEffectiveWeeklyLimitMinutesForWeek(
      employee,
      weekStart,
      weekEnd,
      monthConfig.ruleMode,
    );
    specialRefDivisor = divisor;

    let workedMinutes = 0;
    let restDays = 0;
    let holidayOffDays = 0;
    let hasVacationOrLeave = false;
    let consecutiveWork = 0;
    let hasConsecutiveWorkInWeek = false;

    for (let i = 0; i < 7; i++) {
      const date = addDaysUTC(weekStart, i);
      const entry = entryMap.get(date);
      if (!entry) {
        consecutiveWork = 0;
        continue;
      }
      if (entry.type === "WORK") {
        consecutiveWork += 1;
        if (consecutiveWork >= 2) {
          hasConsecutiveWorkInWeek = true;
        }
        const timing = resolveEntryTiming(entry, shiftsById, company.nightMode);
        if (timing) {
          workedMinutes += timing.metrics.effectiveWorkedMinutes;
        }
      } else {
        consecutiveWork = 0;
        if (entry.type === "OFF") {
          restDays += 1;
        } else if (entry.type === "HOLIDAY_OFF") {
          holidayOffDays += 1;
        } else if (entry.type === "VACATION" || entry.type === "LEAVE") {
          hasVacationOrLeave = true;
        }
      }
    }

    let overtimeMinutes = 0;
    if (employee.regime === "FORA_DA_BASE") {
      overtimeMinutes = 0;
    } else if (employee.regime === "ESCALA_12X36") {
      // Na alternância regular 12×36 não há geração automática de hora extra semanal.
      overtimeMinutes = hasConsecutiveWorkInWeek
        ? Math.max(0, workedMinutes - limitMinutes)
        : 0;
    } else if (employee.regime === "JORNADA_ESPECIAL") {
      specialTotalWorked += workedMinutes;
      specialTotalLimit += hasVacationOrLeave ? workedMinutes : limitMinutes;
      overtimeMinutes = 0;
    } else {
      overtimeMinutes = Math.max(0, workedMinutes - limitMinutes);
    }

    totalOvertimeMinutes += overtimeMinutes;
    if (overtimeMinutes > 0) {
      const hourlyRate = employee.salary / divisor;
      rawOvertimeCost +=
        hourlyRate * (1 + company.extraHourPct / 100) * (overtimeMinutes / 60);
    }

    weeklyBreakdown.push({
      weekStart,
      weekEnd,
      workedMinutes,
      limitMinutes,
      overtimeMinutes,
      restDays,
      minRestDays: hasVacationOrLeave ? 0 : ruleSet.minWeeklyRestDays,
      holidayOffDays,
      divisor,
    });
  }

  if (
    employee.regime === "JORNADA_ESPECIAL" &&
    specialTotalWorked > specialTotalLimit
  ) {
    const excessMinutes = specialTotalWorked - specialTotalLimit;
    totalOvertimeMinutes += excessMinutes;
    const hourlyRate = employee.salary / specialRefDivisor;
    rawOvertimeCost +=
      hourlyRate * (1 + company.extraHourPct / 100) * (excessMinutes / 60);
  }

  const lastWeekDivisor =
    weeklyBreakdown.length > 0
      ? weeklyBreakdown[weeklyBreakdown.length - 1].divisor
      : LABOR_CONFIG.divisors.TRANSITION_42;

  const overtimeCost = roundMoney(rawOvertimeCost);
  const nightPay = calculateNightPay(
    employee.salary,
    lastWeekDivisor,
    totalNightClockMinutes / 60,
    company.nightExtraPct,
    company.nightMode,
  );
  const nightCost = nightPay.nightTotal;
  const dsrReflexCost = roundMoney(
    (overtimeCost + nightCost) * LABOR_CONFIG.dsrReflexFactor,
  );
  const totalExtraCost = roundMoney(overtimeCost + nightCost + dsrReflexCost);

  const alerts = validateEmployeeMonth(
    employee,
    entries,
    prevEntries,
    shifts,
    monthConfig,
    company,
  );

  return {
    employeeId: employee.id,
    totalWorkedMinutes,
    totalOffDays,
    totalHolidayOffDays,
    totalVacationDays,
    totalLeaveDays,
    totalOvertimeMinutes,
    totalNightMinutes: totalNightClockMinutes,
    overtimeCost,
    nightCost,
    dsrReflexCost,
    totalExtraCost,
    alerts,
    weeklyBreakdown,
  };
}
