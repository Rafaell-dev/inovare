import type {
  EmployeeDTO,
  RuleMode,
  RulePeriodKey,
  RuleSet,
} from "@/types/domain";
import { LABOR_CONFIG, RULE_SETS } from "./config";

export function getRulePeriodForDate(
  isoDate: string,
  ruleMode: RuleMode,
): RulePeriodKey {
  if (ruleMode !== "AUTO") {
    return ruleMode;
  }
  if (isoDate >= LABOR_CONFIG.finalStart) {
    return "FINAL_40";
  }
  if (isoDate >= LABOR_CONFIG.transitionStart) {
    return "TRANSITION_42";
  }
  return "PRE_2026";
}

/**
 * Resolve o período aplicável a uma semana iniciada na segunda-feira `weekStartIso`
 * usando os cortes semanais oficiais do modo AUTO.
 */
export function getRulePeriodForWeek(
  weekStartIso: string,
  ruleMode: RuleMode,
): RulePeriodKey {
  if (ruleMode !== "AUTO") {
    return ruleMode;
  }
  if (weekStartIso >= LABOR_CONFIG.autoWeekFinalStart) {
    return "FINAL_40";
  }
  if (weekStartIso >= LABOR_CONFIG.autoWeekTransitionStart) {
    return "TRANSITION_42";
  }
  return "PRE_2026";
}

export function getRuleSetForPeriod(period: RulePeriodKey): RuleSet {
  return RULE_SETS[period];
}

export function getRuleSetForDate(
  isoDate: string,
  ruleMode: RuleMode,
): RuleSet {
  return getRuleSetForPeriod(getRulePeriodForDate(isoDate, ruleMode));
}

export function getRuleSetForWeek(
  weekStartIso: string,
  ruleMode: RuleMode,
): RuleSet {
  return getRuleSetForPeriod(getRulePeriodForWeek(weekStartIso, ruleMode));
}

function getTelemarketingWeeklyHours(isoDate: string): number {
  if (isoDate >= LABOR_CONFIG.telemarketingCut2) {
    return LABOR_CONFIG.dailyLimits.telemarketingCut2WeeklyHours;
  }
  if (isoDate >= LABOR_CONFIG.telemarketingCut1) {
    return LABOR_CONFIG.dailyLimits.telemarketingCut1WeeklyHours;
  }
  return LABOR_CONFIG.dailyLimits.telemarketingBaseWeeklyHours;
}

function getTelemarketingDailyMinutes(isoDate: string): number {
  if (isoDate >= LABOR_CONFIG.telemarketingCut2) {
    return LABOR_CONFIG.dailyLimits.telemarketingCut2DailyMinutes;
  }
  if (isoDate >= LABOR_CONFIG.telemarketingCut1) {
    return LABOR_CONFIG.dailyLimits.telemarketingCut1DailyMinutes;
  }
  return LABOR_CONFIG.dailyLimits.telemarketingBaseDailyMinutes;
}

export function getEffectiveWeeklyLimitMinutes(
  employee: Pick<EmployeeDTO, "regime" | "customWeeklyHours">,
  isoDate: string,
  ruleMode: RuleMode,
): number {
  const periodLimitMinutes =
    employee.regime === "TELEMARKETING"
      ? getTelemarketingWeeklyHours(isoDate) * 60
      : getRuleSetForDate(isoDate, ruleMode).weeklyLimitMinutes;

  if (
    employee.customWeeklyHours !== null &&
    employee.customWeeklyHours > 0
  ) {
    const customMinutes = Math.round(employee.customWeeklyHours * 60);
    return Math.min(customMinutes, periodLimitMinutes);
  }
  return periodLimitMinutes;
}

export function getEffectiveWeeklyLimitMinutesForWeek(
  employee: Pick<EmployeeDTO, "regime" | "customWeeklyHours">,
  weekStartIso: string,
  weekEndIso: string,
  ruleMode: RuleMode,
): number {
  const periodLimitMinutes =
    employee.regime === "TELEMARKETING"
      ? getTelemarketingWeeklyHours(weekEndIso) * 60
      : getRuleSetForWeek(weekStartIso, ruleMode).weeklyLimitMinutes;

  if (
    employee.customWeeklyHours !== null &&
    employee.customWeeklyHours > 0
  ) {
    const customMinutes = Math.round(employee.customWeeklyHours * 60);
    return Math.min(customMinutes, periodLimitMinutes);
  }
  return periodLimitMinutes;
}

export function getEffectiveDailyLimitMinutes(
  employee: Pick<EmployeeDTO, "regime" | "customWeeklyHours">,
  isoDate: string,
  ruleMode: RuleMode,
  allow8h24: boolean,
  hasCollectiveAgreement = false,
): number {
  if (employee.regime === "ESCALA_12X36") {
    return LABOR_CONFIG.dailyLimits.escala12x36Minutes;
  }
  if (employee.regime === "TELEMARKETING") {
    return getTelemarketingDailyMinutes(isoDate);
  }

  const period = getRulePeriodForDate(isoDate, ruleMode);
  if (period === "TRANSITION_42" && (allow8h24 || hasCollectiveAgreement)) {
    return LABOR_CONFIG.dailyLimits.limit8h24Minutes;
  }
  return LABOR_CONFIG.dailyLimits.standardMinutes;
}

export function getEffectiveDivisor(
  employee: Pick<EmployeeDTO, "regime" | "customWeeklyHours">,
  isoDate: string,
  ruleMode: RuleMode,
): number {
  const periodDivisor = getRuleSetForDate(isoDate, ruleMode).defaultDivisor;

  if (employee.regime === "TELEMARKETING") {
    const baseHours = getTelemarketingWeeklyHours(isoDate);
    const effectiveHours =
      employee.customWeeklyHours !== null && employee.customWeeklyHours > 0
        ? Math.min(employee.customWeeklyHours, baseHours)
        : baseHours;
    return Math.round(effectiveHours * 5);
  }

  if (
    employee.customWeeklyHours !== null &&
    employee.customWeeklyHours > 0
  ) {
    const customDivisor = Math.round(employee.customWeeklyHours * 5);
    return Math.min(periodDivisor, customDivisor);
  }

  return periodDivisor;
}

export function getEffectiveDivisorForWeek(
  employee: Pick<EmployeeDTO, "regime" | "customWeeklyHours">,
  weekStartIso: string,
  weekEndIso: string,
  ruleMode: RuleMode,
): number {
  const periodDivisor = getRuleSetForWeek(weekStartIso, ruleMode).defaultDivisor;

  if (employee.regime === "TELEMARKETING") {
    const baseHours = getTelemarketingWeeklyHours(weekEndIso);
    const effectiveHours =
      employee.customWeeklyHours !== null && employee.customWeeklyHours > 0
        ? Math.min(employee.customWeeklyHours, baseHours)
        : baseHours;
    return Math.round(effectiveHours * 5);
  }

  if (
    employee.customWeeklyHours !== null &&
    employee.customWeeklyHours > 0
  ) {
    const customDivisor = Math.round(employee.customWeeklyHours * 5);
    return Math.min(periodDivisor, customDivisor);
  }

  return periodDivisor;
}
