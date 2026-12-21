import type {
  EmployeeDTO,
  EmployeePatternMode,
  GeneratorTarget,
  MonthConfigDTO,
  OperatingDaysMode,
  ScheduleEntryDTO,
  ShiftDTO,
} from "@/types/domain";
import { LABOR_CONFIG } from "./config";
import {
  addDaysUTC,
  getMonthDays,
  getUTCDayOfWeek,
  getWeeksTouchingMonth,
} from "./dates";
import {
  getEffectiveWeeklyLimitMinutesForWeek,
  getRuleSetForWeek,
} from "./divisors";
import { getHolidaysForMonth } from "./holidays";
import { type CompanyRuleContext, calculateShiftMetrics } from "./calculator";

function getPrevStreakDays(
  prevEntries: ScheduleEntryDTO[],
  firstMonthDate: string,
): number {
  const byDate = new Map(prevEntries.map((e) => [e.date, e]));
  let streak = 0;
  let cursor = addDaysUTC(firstMonthDate, -1);
  for (let i = 0; i < 14; i++) {
    const entry = byDate.get(cursor);
    if (entry?.type === "WORK") {
      streak += 1;
      cursor = addDaysUTC(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

function getPrevConsecutiveWorkedSundays(
  prevEntries: ScheduleEntryDTO[],
  firstMonthDate: string,
): number {
  const byDate = new Map(prevEntries.map((e) => [e.date, e]));
  let cursor = addDaysUTC(firstMonthDate, -1);
  while (getUTCDayOfWeek(cursor) !== 0) {
    cursor = addDaysUTC(cursor, -1);
  }
  let count = 0;
  for (let i = 0; i < 6; i++) {
    const entry = byDate.get(cursor);
    if (entry?.type === "WORK") {
      count += 1;
      cursor = addDaysUTC(cursor, -7);
    } else {
      break;
    }
  }
  return count;
}

function getShiftEffectiveMinutes(
  shift: ShiftDTO | undefined,
  company: CompanyRuleContext,
): number {
  if (!shift) return LABOR_CONFIG.dailyLimits.standardMinutes;
  return calculateShiftMetrics(
    shift.startTime,
    shift.endTime,
    shift.breakMinutes,
    company.nightMode,
  ).effectiveWorkedMinutes;
}

function pickBestRestDay(
  candidates: number[], // 0..6 (índice dentro da semana Seg..Dom)
  weekDates: string[],
  weekOffSet: Set<number>,
  prevStreakBeforeWeek: number,
  lockedWorkSet: Set<string>,
): number | null {
  let bestIdx: number | null = null;
  let bestMaxStreak = Number.POSITIVE_INFINITY;

  for (const idx of candidates) {
    if (weekOffSet.has(idx)) continue;
    if (lockedWorkSet.has(weekDates[idx])) continue;

    // Simula a maior sequência de dias trabalhados na semana caso idx vire folga.
    let streak = prevStreakBeforeWeek;
    let maxStreak = streak;
    for (let d = 0; d < 7; d++) {
      if (d === idx || weekOffSet.has(d)) {
        streak = 0;
      } else {
        streak += 1;
        if (streak > maxStreak) maxStreak = streak;
      }
    }

    if (maxStreak < bestMaxStreak) {
      bestMaxStreak = maxStreak;
      bestIdx = idx;
    }
  }

  return bestIdx;
}

export function generateMonthProposal(params: {
  yearMonth: string;
  operatingDays: OperatingDaysMode;
  target: GeneratorTarget;
  employees: EmployeeDTO[];
  shifts: ShiftDTO[];
  existingEntries: ScheduleEntryDTO[];
  prevMonthEntries: ScheduleEntryDTO[];
  monthConfig: MonthConfigDTO;
  company: CompanyRuleContext;
}): ScheduleEntryDTO[] {
  const {
    yearMonth,
    operatingDays,
    target,
    employees,
    shifts,
    existingEntries,
    prevMonthEntries,
    monthConfig,
    company,
  } = params;

  const monthDays = getMonthDays(yearMonth);
  const monthDaySet = new Set(monthDays);
  const shiftsById = new Map(shifts.map((s) => [s.id, s]));
  const holidays = getHolidaysForMonth(
    yearMonth,
    monthConfig.customHolidays,
    monthConfig.removedHolidays,
  );
  const holidaySet = new Set(holidays.map((h) => h.date));

  const existingByEmp = new Map<string, Map<string, ScheduleEntryDTO>>();
  for (const entry of existingEntries) {
    if (!entry.date.startsWith(`${yearMonth}-`)) continue;
    if (!existingByEmp.has(entry.employeeId)) {
      existingByEmp.set(entry.employeeId, new Map());
    }
    existingByEmp.get(entry.employeeId)!.set(entry.date, entry);
  }

  const prevByEmp = new Map<string, ScheduleEntryDTO[]>();
  for (const entry of prevMonthEntries) {
    if (!prevByEmp.has(entry.employeeId)) {
      prevByEmp.set(entry.employeeId, []);
    }
    prevByEmp.get(entry.employeeId)!.push(entry);
  }

  const weeks = getWeeksTouchingMonth(yearMonth);
  const output: ScheduleEntryDTO[] = [];

  employees.forEach((employee, empIndex) => {
    const empExisting = existingByEmp.get(employee.id) ?? new Map<string, ScheduleEntryDTO>();
    const empPrev = prevByEmp.get(employee.id) ?? [];

    // Modo EMPTY_ONLY: preserva integralmente funcionários que já possuem lançamentos no mês.
    if (target === "EMPTY_ONLY" && empExisting.size > 0) {
      for (const date of monthDays) {
        const existing = empExisting.get(date);
        if (existing) {
          output.push({ ...existing });
        }
      }
      return;
    }

    const defaultShift = employee.defaultShiftId
      ? shiftsById.get(employee.defaultShiftId)
      : shifts[0];
    const defaultShiftId = defaultShift?.id ?? null;

    const preserved = new Map<string, ScheduleEntryDTO>();
    for (const date of monthDays) {
      const existing = empExisting.get(date);
      if (existing && (existing.type === "VACATION" || existing.type === "LEAVE")) {
        preserved.set(date, { ...existing });
      }
    }

    // Regime 12×36: alterna plantões e folgas continuando do mês anterior.
    if (employee.regime === "ESCALA_12X36") {
      const dayBeforeFirst = addDaysUTC(monthDays[0], -1);
      const lastPrevEntry = empPrev.find((e) => e.date === dayBeforeFirst);
      let shouldWork = lastPrevEntry
        ? lastPrevEntry.type !== "WORK"
        : empIndex % 2 === 0;

      for (const date of monthDays) {
        const keep = preserved.get(date);
        if (keep) {
          output.push(keep);
          shouldWork = !shouldWork;
          continue;
        }
        if (shouldWork) {
          if (holidaySet.has(date)) {
            output.push({
              employeeId: employee.id,
              date,
              type: "HOLIDAY_OFF",
              shiftId: null,
              customStart: null,
              customEnd: null,
              customBreak: null,
            });
          } else {
            output.push({
              employeeId: employee.id,
              date,
              type: "WORK",
              shiftId: defaultShiftId,
              customStart: null,
              customEnd: null,
              customBreak: null,
            });
          }
        } else {
          output.push({
            employeeId: employee.id,
            date,
            type: "OFF",
            shiftId: null,
            customStart: null,
            customEnd: null,
            customBreak: null,
          });
        }
        shouldWork = !shouldWork;
      }
      return;
    }

    const dailyShiftMinutes = getShiftEffectiveMinutes(defaultShift, company);
    const assigned = new Map<string, ScheduleEntryDTO["type"]>();
    const prevByDate = new Map(empPrev.map((e) => [e.date, e]));

    let runningStreak = getPrevStreakDays(empPrev, monthDays[0]);
    let runningWorkedSundays = getPrevConsecutiveWorkedSundays(empPrev, monthDays[0]);

    const maxConsecutiveSundays = employee.isWoman
      ? LABOR_CONFIG.sundayRest.womanEveryWeeks - 1
      : company.activityType === "COMERCIO"
        ? LABOR_CONFIG.sundayRest.commerceEveryWeeks - 1
        : Number.POSITIVE_INFINITY;

    for (let wIdx = 0; wIdx < weeks.length; wIdx++) {
      const { weekStart, weekEnd } = weeks[wIdx];
      const weekDates: string[] = [];
      for (let d = 0; d < 7; d++) {
        weekDates.push(addDaysUTC(weekStart, d));
      }

      const ruleSet = getRuleSetForWeek(weekStart, monthConfig.ruleMode);
      const minRestDays = ruleSet.minWeeklyRestDays;
      const weeklyLimitMinutes = getEffectiveWeeklyLimitMinutesForWeek(
        employee,
        weekStart,
        weekEnd,
        monthConfig.ruleMode,
      );

      // Respeita lançamentos do mês anterior nos primeiros dias da semana de virada.
      const weekOffSet = new Set<number>();
      let prevStreakBeforeWeek = runningStreak;
      const lockedWorkSet = new Set<string>();
      for (let d = 0; d < 7; d++) {
        const date = weekDates[d];
        if (!monthDaySet.has(date)) {
          const prev = prevByDate.get(date);
          if (prev) {
            if (prev.type === "WORK") {
              lockedWorkSet.add(date);
            } else {
              weekOffSet.add(d);
            }
          }
          if (d === 0) {
            prevStreakBeforeWeek = getPrevStreakDays(empPrev, date);
          }
        }
      }

      // Escolhe folgas semanais conforme regime de funcionamento da empresa.
      const prevOffCount = Array.from(weekOffSet).filter(
        (d) => !monthDaySet.has(weekDates[d]),
      ).length;
      const targetOffInWeek =
        operatingDays === "SEG_SEX"
          ? 2
          : Math.max(minRestDays, prevOffCount);
      const inMonthOnly = (order: number[]) =>
        order.filter((i) => monthDaySet.has(weekDates[i]));

      if (operatingDays === "SEG_SEX") {
        weekOffSet.add(5); // Sáb
        weekOffSet.add(6); // Dom
      } else if (operatingDays === "SEG_SAB") {
        weekOffSet.add(6); // Dom fixo
        if (minRestDays >= 2) {
          const staggeredWeekday = (empIndex + wIdx) % 5; // Seg..Sex
          const baseOrder = [
            staggeredWeekday,
            ...[0, 1, 2, 3, 4].filter((i) => i !== staggeredWeekday),
          ];
          const secondRest =
            pickBestRestDay(
              inMonthOnly(baseOrder),
              weekDates,
              weekOffSet,
              prevStreakBeforeWeek,
              lockedWorkSet,
            ) ??
            pickBestRestDay(
              baseOrder,
              weekDates,
              weekOffSet,
              prevStreakBeforeWeek,
              lockedWorkSet,
            );
          if (secondRest !== null && weekOffSet.size < targetOffInWeek) {
            weekOffSet.add(secondRest);
          }
        }
      } else {
        // TODOS_DIAS: escalona folgas garantindo domingo para mulher (2 sem) e comércio (3 sem).
        const mustRestSunday =
          runningWorkedSundays >= maxConsecutiveSundays ||
          (employee.isWoman && (empIndex + wIdx) % 2 === 0) ||
          (company.activityType === "COMERCIO" && (empIndex + wIdx) % 3 === 0);

        if (mustRestSunday) {
          weekOffSet.add(6); // Domingo
        }

        // Completa até atingir minRestDays, priorizando dias do mês atual quando
        // não há histórico do mês anterior cobrindo os dias iniciais da semana.
        let attempts = 0;
        while (weekOffSet.size < targetOffInWeek && attempts < 7) {
          attempts += 1;
          const preferred = (empIndex * 2 + wIdx + attempts - 1) % 7;
          const baseOrder = [
            preferred,
            ...[0, 1, 2, 3, 4, 5, 6].filter((i) => i !== preferred),
          ];
          const picked =
            pickBestRestDay(
              inMonthOnly(baseOrder),
              weekDates,
              weekOffSet,
              prevStreakBeforeWeek,
              lockedWorkSet,
            ) ??
            pickBestRestDay(
              baseOrder,
              weekDates,
              weekOffSet,
              prevStreakBeforeWeek,
              lockedWorkSet,
            );
          if (picked === null) break;
          weekOffSet.add(picked);
        }
      }

      // Garante que nenhuma sequência ultrapasse 6 dias consecutivos de trabalho.
      const computeMaxStreakInWeek = (): { maxStreak: number; violationIdx: number } => {
        let s = prevStreakBeforeWeek;
        let maxS = s;
        let violationIdx = -1;
        for (let d = 0; d < 7; d++) {
          const date = weekDates[d];
          const isPreservedNonWork = preserved.has(date);
          const isHoliday = holidaySet.has(date);
          const isOff = weekOffSet.has(d) || isPreservedNonWork || isHoliday;
          if (!monthDaySet.has(date) && !prevByDate.has(date)) {
            s = 0;
            continue;
          }
          if (isOff) {
            s = 0;
          } else {
            s += 1;
            if (s > maxS) maxS = s;
            if (s > LABOR_CONFIG.maxConsecutiveWorkDays && violationIdx === -1) {
              violationIdx = d;
            }
          }
        }
        return { maxStreak: maxS, violationIdx };
      };

      let streakCheck = computeMaxStreakInWeek();
      let safety = 0;
      while (
        streakCheck.maxStreak > LABOR_CONFIG.maxConsecutiveWorkDays &&
        safety < 7
      ) {
        safety += 1;
        const idx = streakCheck.violationIdx;
        const fallbackCandidates = idx >= 0
          ? [idx, ...[5, 4, 3, 2, 1, 0, 6].filter((i) => i !== idx)]
          : [5, 4, 3, 2, 1, 0, 6];
        const picked = pickBestRestDay(
          fallbackCandidates.filter((i) => monthDaySet.has(weekDates[i])),
          weekDates,
          weekOffSet,
          prevStreakBeforeWeek,
          lockedWorkSet,
        );
        if (picked === null) break;
        weekOffSet.add(picked);
        streakCheck = computeMaxStreakInWeek();
      }

      // Se as horas projetadas da semana ultrapassarem o limite, acrescenta folga.
      if (employee.regime !== "FORA_DA_BASE" && dailyShiftMinutes > 0) {
        const calcProjectedMinutes = (): number => {
          let total = 0;
          for (let d = 0; d < 7; d++) {
            const date = weekDates[d];
            if (weekOffSet.has(d)) continue;
            if (preserved.has(date)) continue;
            if (holidaySet.has(date)) continue;
            if (!monthDaySet.has(date)) {
              const prev = prevByDate.get(date);
              if (!prev || prev.type !== "WORK") continue;
            }
            total += dailyShiftMinutes;
          }
          return total;
        };

        let hourSafety = 0;
        while (calcProjectedMinutes() > weeklyLimitMinutes && hourSafety < 5) {
          hourSafety += 1;
          const workCandidates = [5, 4, 3, 2, 1, 0, 6].filter(
            (i) =>
              monthDaySet.has(weekDates[i]) &&
              !weekOffSet.has(i) &&
              !preserved.has(weekDates[i]) &&
              !holidaySet.has(weekDates[i]),
          );
          if (workCandidates.length === 0) break;
          const picked = pickBestRestDay(
            workCandidates,
            weekDates,
            weekOffSet,
            prevStreakBeforeWeek,
            lockedWorkSet,
          );
          if (picked === null) break;
          weekOffSet.add(picked);
        }
      }

      // Consolida a semana para os dias pertencentes ao mês alvo.
      for (let d = 0; d < 7; d++) {
        const date = weekDates[d];
        if (!monthDaySet.has(date)) {
          const prev = prevByDate.get(date);
          if (prev?.type === "WORK") {
            runningStreak += 1;
            if (d === 6) runningWorkedSundays += 1;
          } else {
            runningStreak = 0;
            if (d === 6) runningWorkedSundays = 0;
          }
          continue;
        }

        const keep = preserved.get(date);
        if (keep) {
          assigned.set(date, keep.type);
          runningStreak = 0;
          if (d === 6) runningWorkedSundays = 0;
          continue;
        }

        if (weekOffSet.has(d)) {
          assigned.set(date, "OFF");
          runningStreak = 0;
          if (d === 6) runningWorkedSundays = 0;
        } else if (holidaySet.has(date)) {
          assigned.set(date, "HOLIDAY_OFF");
          runningStreak = 0;
          if (d === 6) runningWorkedSundays = 0;
        } else {
          assigned.set(date, "WORK");
          runningStreak += 1;
          if (d === 6) runningWorkedSundays += 1;
        }
      }
    }

    for (const date of monthDays) {
      const keep = preserved.get(date);
      if (keep) {
        output.push(keep);
        continue;
      }
      const type = assigned.get(date) ?? "WORK";
      output.push({
        employeeId: employee.id,
        date,
        type,
        shiftId: type === "WORK" ? defaultShiftId : null,
        customStart: null,
        customEnd: null,
        customBreak: null,
      });
    }
  });

  return output;
}

export function generateEmployeePattern(params: {
  employee: EmployeeDTO;
  yearMonth: string;
  pattern: EmployeePatternMode;
  startDay: number;
  defaultShiftId: string | null;
  holidayDates: string[];
}): ScheduleEntryDTO[] {
  const {
    employee,
    yearMonth,
    pattern,
    startDay,
    defaultShiftId,
    holidayDates,
  } = params;

  const monthDays = getMonthDays(yearMonth);
  const holidaySet = new Set(holidayDates);
  const safeStart = Math.max(0, Math.floor(startDay || 0));

  return monthDays.map((date, idx) => {
    const dow = getUTCDayOfWeek(date); // 0=Dom .. 6=Sáb
    let isWorkDay = true;

    switch (pattern) {
      case "5x2_SEG_SEX":
        isWorkDay = dow !== 0 && dow !== 6;
        break;
      case "6x1_DOM":
        isWorkDay = dow !== 0;
        break;
      case "5x2_SEG_DOM_ROT": {
        // 2 folgas consecutivas rotativas com base no startDay (0..6).
        const weekIndex = Math.floor((idx + ((getUTCDayOfWeek(monthDays[0]) + 6) % 7)) / 7);
        const firstOffDow = (safeStart + weekIndex) % 7;
        const secondOffDow = (firstOffDow + 1) % 7;
        isWorkDay = dow !== firstOffDow && dow !== secondOffDow;
        break;
      }
      case "12x36": {
        const dayOfMonth = idx + 1;
        const startOffset = safeStart > 0 ? safeStart : 1;
        isWorkDay = Math.abs(dayOfMonth - startOffset) % 2 === 0;
        break;
      }
    }

    if (!isWorkDay) {
      return {
        employeeId: employee.id,
        date,
        type: "OFF",
        shiftId: null,
        customStart: null,
        customEnd: null,
        customBreak: null,
      };
    }

    if (holidaySet.has(date)) {
      return {
        employeeId: employee.id,
        date,
        type: "HOLIDAY_OFF",
        shiftId: null,
        customStart: null,
        customEnd: null,
        customBreak: null,
      };
    }

    return {
      employeeId: employee.id,
      date,
      type: "WORK",
      shiftId: defaultShiftId,
      customStart: null,
      customEnd: null,
      customBreak: null,
    };
  });
}
