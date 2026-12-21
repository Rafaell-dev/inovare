import type {
  EmployeeDTO,
  LaborAlert,
  MonthConfigDTO,
  RulePeriodKey,
  ScheduleEntryDTO,
  ShiftDTO,
  SimulatorDayInput,
  SimulatorOptions,
  SimulatorPresetKey,
  SimulatorResult,
  SimulatorWeekResult,
} from "@/types/domain";
import { LABOR_CONFIG, LEGAL_BASIS } from "./config";
import {
  addDaysUTC,
  diffDaysUTC,
  formatDayMonthBR,
  getMonthDays,
  getUTCDayOfWeek,
  getWeeksEndingInMonth,
  roundMoney,
} from "./dates";
import {
  getEffectiveDailyLimitMinutes,
  getEffectiveWeeklyLimitMinutesForWeek,
  getRulePeriodForDate,
  getRulePeriodForWeek,
  getRuleSetForPeriod,
} from "./divisors";
import {
  type CompanyRuleContext,
  calculateNightPay,
  calculateOvertime,
  formatMinutes,
  resolveEntryTiming,
} from "./calculator";

interface ValidationWindow {
  targetDates: string[];
  targetDateSet: Set<string>;
  weeks: Array<{ weekStart: string; weekEnd: string }>;
}

function runValidation(
  employee: EmployeeDTO,
  entries: ScheduleEntryDTO[],
  prevEntries: ScheduleEntryDTO[],
  shifts: ShiftDTO[],
  monthConfig: MonthConfigDTO,
  company: CompanyRuleContext,
  window: ValidationWindow,
): LaborAlert[] {
  const alerts: LaborAlert[] = [];
  if (employee.regime === "FORA_DA_BASE") {
    return alerts;
  }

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

  const allSortedDates = Array.from(entryMap.keys()).sort();
  if (allSortedDates.length === 0) return alerts;

  let alertSeq = 1;
  const pushAlert = (alert: Omit<LaborAlert, "id">) => {
    alerts.push({
      id: `${employee.id}-${alert.code}-${alertSeq++}`,
      ...alert,
    });
  };

  // 1. Folgas semanais (ou mínimo mensal se allowSpreadRest)
  let requiredMonthlyOff = 0;
  let totalTargetOff = 0;
  let specialTotalWorked = 0;
  let specialTotalLimit = 0;

  for (const { weekStart, weekEnd } of window.weeks) {
    const period = getRulePeriodForWeek(weekStart, monthConfig.ruleMode);
    const ruleSet = getRuleSetForPeriod(period);
    const limitMinutes = getEffectiveWeeklyLimitMinutesForWeek(
      employee,
      weekStart,
      weekEnd,
      monthConfig.ruleMode,
    );

    let workedMinutes = 0;
    let restDays = 0;
    let nonOffCount = 0;
    let entryCount = 0;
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
      entryCount += 1;
      if (entry.type === "WORK") {
        nonOffCount += 1;
        consecutiveWork += 1;
        if (consecutiveWork >= 2) hasConsecutiveWorkInWeek = true;
        const timing = resolveEntryTiming(entry, shiftsById, company.nightMode);
        if (timing) {
          workedMinutes += timing.metrics.effectiveWorkedMinutes;
        }
      } else {
        consecutiveWork = 0;
        if (entry.type === "OFF") {
          restDays += 1;
        } else if (entry.type === "VACATION" || entry.type === "LEAVE") {
          hasVacationOrLeave = true;
        } else if (entry.type === "HOLIDAY_OFF") {
          // HOLIDAY_OFF (FR) NÃO conta como folga semanal (OFF).
          nonOffCount += 1;
        }
      }
    }

    if (entryCount === 0) continue;

    if (!hasVacationOrLeave) {
      const isIncompleteWithoutViolation =
        entryCount < 7 && nonOffCount <= 7 - ruleSet.minWeeklyRestDays;
      if (!isIncompleteWithoutViolation) {
        requiredMonthlyOff += ruleSet.minWeeklyRestDays;
        totalTargetOff += restDays;

        if (!monthConfig.allowSpreadRest && restDays < ruleSet.minWeeklyRestDays) {
          pushAlert({
            code: "MISSING_WEEKLY_REST",
            severity: "error",
            title: "Folga semanal insuficiente",
            message: `Semana de ${formatDayMonthBR(weekStart)} a ${formatDayMonthBR(weekEnd)} possui ${restDays} folga(s), abaixo do mínimo de ${ruleSet.minWeeklyRestDays}. Feriado (FR) não substitui a folga semanal.`,
            dates: [formatDayMonthBR(weekStart), formatDayMonthBR(weekEnd)],
            legalBasis: LEGAL_BASIS.WEEKLY_REST,
          });
        }
      }
    }

    // 6. Limite semanal
    if (employee.regime === "ESCALA_12X36") {
      if (hasConsecutiveWorkInWeek && workedMinutes > limitMinutes) {
        pushAlert({
          code: "WEEKLY_LIMIT_EXCEEDED",
          severity: "warning",
          title: "Carga semanal excedida (12×36)",
          message: `Semana de ${formatDayMonthBR(weekStart)} a ${formatDayMonthBR(weekEnd)} totalizou ${formatMinutes(workedMinutes)} (limite ${formatMinutes(limitMinutes)}) com plantões consecutivos.`,
          dates: [formatDayMonthBR(weekStart), formatDayMonthBR(weekEnd)],
          legalBasis: LEGAL_BASIS.ESCALA_12X36,
        });
      }
    } else if (employee.regime === "JORNADA_ESPECIAL") {
      specialTotalWorked += workedMinutes;
      specialTotalLimit += hasVacationOrLeave ? workedMinutes : limitMinutes;
    } else if (workedMinutes > limitMinutes) {
      pushAlert({
        code: "WEEKLY_LIMIT_EXCEEDED",
        severity: "warning",
        title: "Limite semanal excedido",
        message: `Semana de ${formatDayMonthBR(weekStart)} a ${formatDayMonthBR(weekEnd)} somou ${formatMinutes(workedMinutes)}, excedendo o limite de ${formatMinutes(limitMinutes)} (+${formatMinutes(workedMinutes - limitMinutes)}).`,
        dates: [formatDayMonthBR(weekStart), formatDayMonthBR(weekEnd)],
        legalBasis:
          employee.regime === "TELEMARKETING"
            ? LEGAL_BASIS.TELEMARKETING
            : LEGAL_BASIS.WEEKLY_LIMIT,
      });
    }
  }

  if (monthConfig.allowSpreadRest && totalTargetOff < requiredMonthlyOff) {
    pushAlert({
      code: "MISSING_MONTHLY_REST",
      severity: "error",
      title: "Folgas mensais insuficientes",
      message: `Total de ${totalTargetOff} folga(s) nas semanas analisadas, abaixo do mínimo acumulado de ${requiredMonthlyOff} folga(s).`,
      dates: [],
      legalBasis: LEGAL_BASIS.WEEKLY_REST,
    });
  }

  if (
    employee.regime === "JORNADA_ESPECIAL" &&
    specialTotalWorked > specialTotalLimit
  ) {
    pushAlert({
      code: "SPECIAL_SHIFT_MONTHLY_LIMIT",
      severity: "warning",
      title: "Média mensal acima do limite",
      message: `Jornada especial somou ${formatMinutes(specialTotalWorked)} no mês, acima da referência acumulada de ${formatMinutes(specialTotalLimit)}.`,
      dates: [],
      legalBasis: LEGAL_BASIS.SPECIAL_SHIFT,
    });
  }

  // 2. Máximo de 6 dias consecutivos (ou 2 plantões seguidos na 12×36)
  const firstTargetDate = window.targetDates[0];
  const lastTargetDate = window.targetDates[window.targetDates.length - 1];
  const firstRelevantDate = firstTargetDate
    ? addDaysUTC(firstTargetDate, -14)
    : allSortedDates[0];

  let workStreak: string[] = [];
  const flushStreak = () => {
    if (workStreak.length === 0) return;
    const touchesTarget = workStreak.some((d) => window.targetDateSet.has(d));
    if (touchesTarget) {
      if (employee.regime === "ESCALA_12X36" && workStreak.length >= 2) {
        pushAlert({
          code: "ESCALA_12X36_CONSECUTIVE",
          severity: "error",
          title: "Plantões 12×36 consecutivos",
          message: `Escala 12×36 apresenta ${workStreak.length} plantões seguidos sem descanso de 36h (${workStreak.map(formatDayMonthBR).join(", ")}).`,
          dates: workStreak.map(formatDayMonthBR),
          legalBasis: LEGAL_BASIS.ESCALA_12X36,
        });
      } else if (
        employee.regime !== "ESCALA_12X36" &&
        workStreak.length > LABOR_CONFIG.maxConsecutiveWorkDays
      ) {
        pushAlert({
          code: "MAX_CONSECUTIVE_DAYS",
          severity: "error",
          title: "Mais de 6 dias consecutivos trabalhados",
          message: `Foram trabalhados ${workStreak.length} dias seguidos sem folga (${formatDayMonthBR(workStreak[0])} a ${formatDayMonthBR(workStreak[workStreak.length - 1])}).`,
          dates: workStreak.map(formatDayMonthBR),
          legalBasis: LEGAL_BASIS.CONSECUTIVE_DAYS,
        });
      }
    }
    workStreak = [];
  };

  if (firstRelevantDate && lastTargetDate) {
    let cursor = firstRelevantDate;
    while (cursor <= lastTargetDate) {
      const entry = entryMap.get(cursor);
      if (entry?.type === "WORK") {
        workStreak.push(cursor);
      } else {
        flushStreak();
      }
      cursor = addDaysUTC(cursor, 1);
    }
    flushStreak();
  }

  // 3. Folga dominical (CLT art. 386 mulher: 2 sem; Lei 10.101/2000 comércio: 3 sem)
  const checkWomanSunday = employee.isWoman;
  const checkCommerceSunday =
    !employee.isWoman && company.activityType === "COMERCIO";

  if (checkWomanSunday || checkCommerceSunday) {
    const maxConsecutiveSundays = checkWomanSunday
      ? LABOR_CONFIG.sundayRest.womanEveryWeeks - 1
      : LABOR_CONFIG.sundayRest.commerceEveryWeeks - 1;

    const sundaysInRange: string[] = [];
    if (firstRelevantDate && lastTargetDate) {
      let cursor = addDaysUTC(firstRelevantDate, -14);
      while (cursor <= lastTargetDate) {
        if (getUTCDayOfWeek(cursor) === 0 && entryMap.has(cursor)) {
          sundaysInRange.push(cursor);
        }
        cursor = addDaysUTC(cursor, 1);
      }
    }

    let workedSundayStreak: string[] = [];
    for (const sun of sundaysInRange) {
      const prevSun = workedSundayStreak[workedSundayStreak.length - 1];
      if (prevSun && diffDaysUTC(prevSun, sun) !== 7) {
        workedSundayStreak = [];
      }

      const entry = entryMap.get(sun);
      if (entry?.type === "WORK") {
        workedSundayStreak.push(sun);
        if (
          workedSundayStreak.length > maxConsecutiveSundays &&
          window.targetDateSet.has(sun)
        ) {
          if (checkWomanSunday) {
            pushAlert({
              code: "WOMAN_SUNDAY_REST",
              severity: "error",
              title: "Folga dominical vencida (mulher)",
              message: `Escala apresenta ${workedSundayStreak.length} domingos consecutivos trabalhados (${workedSundayStreak.map(formatDayMonthBR).join(", ")}). Garantir ao menos 1 domingo de folga a cada 2 semanas.`,
              dates: workedSundayStreak.map(formatDayMonthBR),
              legalBasis: LEGAL_BASIS.WOMAN_SUNDAY,
            });
          } else {
            pushAlert({
              code: "COMMERCE_SUNDAY_REST",
              severity: "error",
              title: "Folga dominical vencida (comércio)",
              message: `Escala apresenta ${workedSundayStreak.length} domingos consecutivos trabalhados (${workedSundayStreak.map(formatDayMonthBR).join(", ")}). Garantir ao menos 1 domingo de folga a cada 3 semanas.`,
              dates: workedSundayStreak.map(formatDayMonthBR),
              legalBasis: LEGAL_BASIS.COMMERCE_SUNDAY,
            });
          }
        }
      } else {
        workedSundayStreak = [];
      }
    }
  }

  // 4. Interjornada (11h entre jornadas seguidas; 35h com 1 folga intermediária)
  // 5. Limite diário (8h / 8h24 no período 42h com flag / telemarketing / teto 10h)
  for (const date of window.targetDates) {
    const entry = entryMap.get(date);
    if (!entry || entry.type !== "WORK") continue;

    const currTiming = resolveEntryTiming(entry, shiftsById, company.nightMode);
    if (!currTiming) continue;

    // 4a. Interjornada 11h com o dia imediatamente anterior
    const prevDate1 = addDaysUTC(date, -1);
    const prevEntry1 = entryMap.get(prevDate1);
    if (prevEntry1?.type === "WORK") {
      const prevTiming1 = resolveEntryTiming(
        prevEntry1,
        shiftsById,
        company.nightMode,
      );
      if (prevTiming1) {
        const gapMinutes =
          currTiming.startMinutes + 1440 - prevTiming1.endMinutesAdjusted;
        if (gapMinutes < LABOR_CONFIG.interjornada.minMinutes) {
          pushAlert({
            code: "INTERJORNADA_11H",
            severity: "error",
            title: "Interjornada inferior a 11h",
            message: `Descanso entre ${formatDayMonthBR(prevDate1)} (${prevTiming1.endTime}) e ${formatDayMonthBR(date)} (${currTiming.startTime}) é de apenas ${formatMinutes(gapMinutes)} (mínimo 11h00).`,
            dates: [formatDayMonthBR(prevDate1), formatDayMonthBR(date)],
            legalBasis: LEGAL_BASIS.INTERJORNADA,
          });
        }
      }
    }

    // 4b. Interjornada 35h quando há 1 dia de folga (OFF) entre duas jornadas
    const prevDate2 = addDaysUTC(date, -2);
    const prevEntry2 = entryMap.get(prevDate2);
    if (prevEntry1?.type === "OFF" && prevEntry2?.type === "WORK") {
      const prevTiming2 = resolveEntryTiming(
        prevEntry2,
        shiftsById,
        company.nightMode,
      );
      if (prevTiming2) {
        const gapMinutes =
          currTiming.startMinutes + 2880 - prevTiming2.endMinutesAdjusted;
        if (gapMinutes < LABOR_CONFIG.interjornada.withRestMinutes) {
          pushAlert({
            code: "INTERJORNADA_35H",
            severity: "error",
            title: "Interjornada com folga inferior a 35h",
            message: `Descanso com folga entre ${formatDayMonthBR(prevDate2)} (${prevTiming2.endTime}) e ${formatDayMonthBR(date)} (${currTiming.startTime}) é de ${formatMinutes(gapMinutes)} (mínimo 35h00 = 11h + 24h).`,
            dates: [
              formatDayMonthBR(prevDate2),
              formatDayMonthBR(prevDate1),
              formatDayMonthBR(date),
            ],
            legalBasis: LEGAL_BASIS.INTERJORNADA,
          });
        }
      }
    }

    // 5. Limite diário
    const worked = currTiming.metrics.workedMinutes;
    const effectiveDailyLimit = getEffectiveDailyLimitMinutes(
      employee,
      date,
      monthConfig.ruleMode,
      monthConfig.allow8h24,
    );
    const period = getRulePeriodForDate(date, monthConfig.ruleMode);

    if (employee.regime === "ESCALA_12X36") {
      if (worked > LABOR_CONFIG.dailyLimits.escala12x36Minutes) {
        pushAlert({
          code: "DAILY_LIMIT_12H",
          severity: "warning",
          title: "Plantão acima de 12h",
          message: `Dia ${formatDayMonthBR(date)} soma ${formatMinutes(worked)}, acima de 12h00 da escala 12×36.`,
          dates: [formatDayMonthBR(date)],
          legalBasis: LEGAL_BASIS.ESCALA_12X36,
        });
      }
      continue;
    }

    if (worked > LABOR_CONFIG.dailyLimits.absoluteMaxMinutes) {
      pushAlert({
        code: "DAILY_LIMIT_10H",
        severity: "error",
        title: "Teto diário de 10h excedido",
        message: `Dia ${formatDayMonthBR(date)} soma ${formatMinutes(worked)}, ultrapassando o teto absoluto de 10h00 (CLT art. 59).`,
        dates: [formatDayMonthBR(date)],
        legalBasis: LEGAL_BASIS.DAILY_LIMIT,
      });
    } else if (worked > effectiveDailyLimit) {
      if (
        employee.regime !== "TELEMARKETING" &&
        period === "TRANSITION_42" &&
        worked <= LABOR_CONFIG.dailyLimits.limit8h24Minutes &&
        !monthConfig.allow8h24
      ) {
        pushAlert({
          code: "DAILY_LIMIT_8H24_FLAG",
          severity: "error",
          title: "Jornada de até 8h24 sem habilitação",
          message: `Dia ${formatDayMonthBR(date)} tem ${formatMinutes(worked)} na fase 42h sem a opção de 8h24 habilitada (liminar ADIs 8.041 e 8.042 / acordo coletivo).`,
          dates: [formatDayMonthBR(date)],
          legalBasis: LEGAL_BASIS.LIMIT_8H24,
        });
      } else {
        pushAlert({
          code: "DAILY_LIMIT_EXCEEDED",
          severity: "warning",
          title: "Limite diário excedido",
          message: `Dia ${formatDayMonthBR(date)} soma ${formatMinutes(worked)}, acima do limite ordinário de ${formatMinutes(effectiveDailyLimit)}.`,
          dates: [formatDayMonthBR(date)],
          legalBasis:
            employee.regime === "TELEMARKETING"
              ? LEGAL_BASIS.TELEMARKETING
              : LEGAL_BASIS.DAILY_LIMIT,
        });
      }
    }
  }

  return alerts;
}

export function validateEmployeeMonth(
  employee: EmployeeDTO,
  entries: ScheduleEntryDTO[],
  prevEntries: ScheduleEntryDTO[],
  shifts: ShiftDTO[],
  monthConfig: MonthConfigDTO,
  company: CompanyRuleContext,
): LaborAlert[] {
  const targetDates = getMonthDays(monthConfig.yearMonth);
  const weeks = getWeeksEndingInMonth(monthConfig.yearMonth);
  return runValidation(employee, entries, prevEntries, shifts, monthConfig, company, {
    targetDates,
    targetDateSet: new Set(targetDates),
    weeks,
  });
}

const WEEKDAY_LABELS = [
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
  "Dom",
] as const;

function buildTwoWeekDays(
  patternFn: (dayIndex: number) => {
    working: boolean;
    startTime: string;
    endTime: string;
    breakMinutes: number;
  },
): SimulatorDayInput[] {
  const days: SimulatorDayInput[] = [];
  for (let i = 0; i < 14; i++) {
    const cfg = patternFn(i);
    days.push({
      dayIndex: i,
      dayLabel: WEEKDAY_LABELS[i % 7],
      week: i < 7 ? 1 : 2,
      working: cfg.working,
      startTime: cfg.startTime,
      endTime: cfg.endTime,
      breakMinutes: cfg.breakMinutes,
    });
  }
  return days;
}

export const SIMULATOR_PRESETS: Record<
  SimulatorPresetKey,
  {
    label: string;
    description: string;
    days: SimulatorDayInput[];
    is12x36?: boolean;
    recommendedPeriod: RulePeriodKey;
  }
> = {
  "6x1_44": {
    label: "6×1 · 44h/sem (7h20/dia)",
    description:
      "Modelo tradicional anterior a 16/12/2026: segunda a sábado, 08:00–16:20 (1h intervalo), folga no domingo.",
    recommendedPeriod: "PRE_2026",
    days: buildTwoWeekDays((i) => ({
      working: i % 7 !== 6,
      startTime: "08:00",
      endTime: "16:20",
      breakMinutes: 60,
    })),
  },
  "5x2_8h24": {
    label: "5×2 · 42h/sem (8h24/dia)",
    description:
      "Transição de 16/12/2026 a 15/12/2027: segunda a sexta, 08:00–17:24 (1h intervalo), com folgas no sábado e domingo.",
    recommendedPeriod: "TRANSITION_42",
    days: buildTwoWeekDays((i) => ({
      working: i % 7 < 5,
      startTime: "08:00",
      endTime: "17:24",
      breakMinutes: 60,
    })),
  },
  "5x2_8h": {
    label: "5×2 · 40h/sem (8h00/dia)",
    description:
      "Regime final a partir de 16/12/2027: segunda a sexta, 08:00–17:00 (1h intervalo), com 2 folgas semanais.",
    recommendedPeriod: "FINAL_40",
    days: buildTwoWeekDays((i) => ({
      working: i % 7 < 5,
      startTime: "08:00",
      endTime: "17:00",
      breakMinutes: 60,
    })),
  },
  "6x1_7h20": {
    label: "6×1 · 7h20/dia (impacto na transição)",
    description:
      "Mantém 6×1 de 7h20/dia (44h/sem) para visualizar horas extras e alerta da 2ª folga na fase de 42h e 40h.",
    recommendedPeriod: "TRANSITION_42",
    days: buildTwoWeekDays((i) => ({
      working: i % 7 !== 6,
      startTime: "08:00",
      endTime: "16:20",
      breakMinutes: 60,
    })),
  },
  "12x36": {
    label: "12×36 · Plantão alternado",
    description:
      "Plantões de 12h (07:00–19:00, 1h intervalo) com 36h de descanso ininterrupto entre jornadas.",
    is12x36: true,
    recommendedPeriod: "TRANSITION_42",
    days: buildTwoWeekDays((i) => ({
      working: i % 2 === 0,
      startTime: "07:00",
      endTime: "19:00",
      breakMinutes: 60,
    })),
  },
  noturno_5x2: {
    label: "Noturno 5×2 · 22h–05h",
    description:
      "Segunda a sexta em horário urbano noturno (22:00–05:00, 1h intervalo), com redução da hora noturna (6h51/dia efetivas).",
    recommendedPeriod: "FINAL_40",
    days: buildTwoWeekDays((i) => ({
      working: i % 7 < 5,
      startTime: "22:00",
      endTime: "05:00",
      breakMinutes: 60,
    })),
  },
};

const SIMULATOR_BASE_MONDAY: Record<RulePeriodKey, string> = {
  PRE_2026: "2026-11-02",
  TRANSITION_42: "2027-01-04",
  FINAL_40: "2028-01-03",
};

export function simulateTwoWeeks(
  days: SimulatorDayInput[],
  options: SimulatorOptions,
): SimulatorResult {
  const baseMonday = SIMULATOR_BASE_MONDAY[options.rulePeriod];
  const yearMonth = baseMonday.slice(0, 7);
  const ruleSet = getRuleSetForPeriod(options.rulePeriod);

  const syntheticEmployee: EmployeeDTO = {
    id: "simulator-employee",
    companyId: "simulator-company",
    name: "Simulação",
    cpf: "",
    role: "Simulado",
    admissionDate: "",
    salary: options.salary,
    customWeeklyHours: null,
    defaultShiftId: null,
    isWoman: options.isWoman,
    regime: options.is12x36 ? "ESCALA_12X36" : "COMUM",
  };

  const monthConfig: MonthConfigDTO = {
    companyId: "simulator-company",
    yearMonth,
    ruleMode: options.rulePeriod,
    allow8h24: options.allow8h24,
    hasCompensationAgreement: options.hasCompensationAgreement,
    allowSpreadRest: false,
    customHolidays: [],
    removedHolidays: [],
  };

  const company: CompanyRuleContext = {
    activityType: options.activityType,
    extraHourPct: options.extraHourPct,
    nightExtraPct: options.nightExtraPct,
    nightMode: options.nightMode,
  };

  const orderedDays = [...days].sort((a, b) => a.dayIndex - b.dayIndex).slice(0, 14);
  const entries: ScheduleEntryDTO[] = [];
  const targetDates: string[] = [];

  for (let i = 0; i < orderedDays.length; i++) {
    const day = orderedDays[i];
    const date = addDaysUTC(baseMonday, i);
    targetDates.push(date);
    entries.push({
      employeeId: syntheticEmployee.id,
      date,
      type: day.working ? "WORK" : "OFF",
      shiftId: null,
      customStart: day.working ? day.startTime : null,
      customEnd: day.working ? day.endTime : null,
      customBreak: day.working ? day.breakMinutes : null,
    });
  }

  const week1Start = baseMonday;
  const week1End = addDaysUTC(baseMonday, 6);
  const week2Start = addDaysUTC(baseMonday, 7);
  const week2End = addDaysUTC(baseMonday, 13);

  const shiftsById = new Map<string, ShiftDTO>();

  const summarizeWeek = (
    weekNum: 1 | 2,
    startIdx: number,
  ): SimulatorWeekResult => {
    let workedMinutes = 0;
    let restDays = 0;
    let nightMinutes = 0;
    let consecutive = 0;
    let hasConsecutive = false;

    for (let i = startIdx; i < Math.min(startIdx + 7, entries.length); i++) {
      const entry = entries[i];
      if (entry.type === "WORK") {
        consecutive += 1;
        if (consecutive >= 2) hasConsecutive = true;
        const timing = resolveEntryTiming(entry, shiftsById, options.nightMode);
        if (timing) {
          workedMinutes += timing.metrics.effectiveWorkedMinutes;
          nightMinutes += timing.metrics.nightClockMinutes;
        }
      } else {
        consecutive = 0;
        if (entry.type === "OFF") restDays += 1;
      }
    }

    const overtimeMinutes = options.is12x36
      ? hasConsecutive
        ? Math.max(0, workedMinutes - ruleSet.weeklyLimitMinutes)
        : 0
      : Math.max(0, workedMinutes - ruleSet.weeklyLimitMinutes);

    return {
      week: weekNum,
      workedMinutes,
      limitMinutes: ruleSet.weeklyLimitMinutes,
      overtimeMinutes,
      restDays,
      nightMinutes,
    };
  };

  const w1 = summarizeWeek(1, 0);
  const w2 = summarizeWeek(2, 7);
  const totalOvertimeMinutes = w1.overtimeMinutes + w2.overtimeMinutes;
  const totalNightMinutes = w1.nightMinutes + w2.nightMinutes;

  const overtimeCalc = calculateOvertime(
    options.salary,
    ruleSet.defaultDivisor,
    totalOvertimeMinutes / 60,
    options.extraHourPct,
  );
  const nightCalc = calculateNightPay(
    options.salary,
    ruleSet.defaultDivisor,
    totalNightMinutes / 60,
    options.nightExtraPct,
    options.nightMode,
  );

  // Extrapola as 2 semanas simuladas para estimativa mensal (×2 = 4 semanas).
  const estimatedMonthlyExtraCost = roundMoney(
    (overtimeCalc.total + nightCalc.total) * 2,
  );

  const alerts = runValidation(
    syntheticEmployee,
    entries,
    [],
    [],
    monthConfig,
    company,
    {
      targetDates,
      targetDateSet: new Set(targetDates),
      weeks: [
        { weekStart: week1Start, weekEnd: week1End },
        { weekStart: week2Start, weekEnd: week2End },
      ],
    },
  );

  return {
    weeks: [w1, w2],
    totalOvertimeMinutes,
    totalNightMinutes,
    estimatedMonthlyExtraCost,
    alerts,
  };
}
