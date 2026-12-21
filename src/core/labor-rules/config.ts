import type { NightMode, RulePeriodKey, RuleSet } from "@/types/domain";

export interface NightShiftRuleConfig {
  startHour: number;
  endHour: number;
  startMinutes: number;
  endMinutes: number;
  reductionFactor: number;
  defaultPct: number;
}

export const LABOR_CONFIG = {
  // Datas de corte oficiais (EC 141/2026 e Decreto 13.173/2026)
  preCutoffEnd: "2026-12-15",
  transitionStart: "2026-12-16",
  transitionEnd: "2027-12-15",
  finalStart: "2027-12-16",

  // Datas de corte por segunda-feira da semana (modo AUTO)
  autoWeekPreCutoffEnd: "2026-12-07",
  autoWeekTransitionStart: "2026-12-14",
  autoWeekFinalStart: "2027-12-13",

  // Escalonamento especial de telemarketing (36h -> 34h -> 30h)
  telemarketingCut1: "2027-12-16", // 34h/sem, 6h48/dia
  telemarketingCut2: "2028-12-16", // 30h/sem, 6h00/dia

  divisors: {
    PRE_2026: 220,
    TRANSITION_42: 210,
    FINAL_40: 200,
  } as const satisfies Record<RulePeriodKey, number>,

  weeklyLimitsHours: {
    PRE_2026: 44,
    TRANSITION_42: 42,
    FINAL_40: 40,
  } as const satisfies Record<RulePeriodKey, number>,

  dailyLimits: {
    standardHours: 8,
    standardMinutes: 480,
    limit8h24Minutes: 504, // 8h24min
    absoluteMaxHours: 10,
    absoluteMaxMinutes: 600, // CLT art. 59
    transition6x1Minutes: 432, // 7h12min
    telemarketingBaseWeeklyHours: 36,
    telemarketingCut1WeeklyHours: 34,
    telemarketingCut2WeeklyHours: 30,
    telemarketingBaseDailyMinutes: 432, // 7h12min (36h / 5)
    telemarketingCut1DailyMinutes: 408, // 6h48min (34h / 5)
    telemarketingCut2DailyMinutes: 360, // 6h00min (30h / 5)
    escala12x36Minutes: 720, // 12h00min
  } as const,

  interjornada: {
    minHours: 11,
    minMinutes: 660,
    withRestHours: 35,
    withRestMinutes: 2100, // 11h + 24h de descanso
  } as const,

  maxConsecutiveWorkDays: 6,

  sundayRest: {
    womanEveryWeeks: 2,
    commerceEveryWeeks: 3,
  } as const,

  nightShift: {
    URBANO: {
      startHour: 22,
      endHour: 5,
      startMinutes: 22 * 60,
      endMinutes: 5 * 60,
      reductionFactor: 60 / 52.5,
      defaultPct: 20,
    },
    RURAL_LAVOURA: {
      startHour: 21,
      endHour: 5,
      startMinutes: 21 * 60,
      endMinutes: 5 * 60,
      reductionFactor: 1,
      defaultPct: 25,
    },
    RURAL_PECUARIA: {
      startHour: 20,
      endHour: 4,
      startMinutes: 20 * 60,
      endMinutes: 4 * 60,
      reductionFactor: 1,
      defaultPct: 25,
    },
  } as const satisfies Record<NightMode, NightShiftRuleConfig>,

  dsrReflexFactor: 1 / 6,
} as const;

export const LEGAL_BASIS = {
  SALARY_IMMUTABILITY:
    "EC 141/2026 (irredutibilidade salarial na transição da jornada de 44h para 42h e 40h semanais) e Decreto 13.173/2026.",
  DIVISOR:
    "EC 141/2026, Decreto 13.173/2026 e Portaria MTE 2.041/2026 (retificada em 25/11/2026) — divisores mensais 220 (44h), 210 (42h) e 200 (40h), ou proporcional (jornada semanal × 5).",
  WEEKLY_REST:
    "EC 141/2026, Decreto 13.173/2026 e CLT art. 67 — repouso semanal remunerado (1 folga até 15/12/2026; 2 folgas semanais na transição 42h e regime final 40h).",
  CONSECUTIVE_DAYS:
    "TST OJ 410 da SDI-1 e CLT art. 67 — concessão do repouso semanal após o 6º dia consecutivo de trabalho (máximo de 6 dias seguidos).",
  DAILY_LIMIT:
    "EC 141/2026 e CLT art. 59 — limite ordinário de 8h diárias e teto absoluto de 10h diárias com horas extras.",
  LIMIT_8H24:
    "Liminar nas ADIs 8.041 e 8.042 (STF) e Portaria MTE 2.041/2026 (retificada em 25/11/2026) — jornada diária de até 8h24min na fase 42h (5×2) mediante habilitação/acordo.",
  WEEKLY_LIMIT:
    "EC 141/2026 e Decreto 13.173/2026 — limites semanais de 44h (até 15/12/2026), 42h (16/12/2026 a 15/12/2027) e 40h (a partir de 16/12/2027).",
  INTERJORNADA:
    "CLT arts. 66 e 67 — intervalo interjornada mínimo de 11h entre jornadas consecutivas e 35h (11h + 24h) com 1 folga semanal.",
  WOMAN_SUNDAY:
    "CLT art. 386 — escala de revezamento quinzenal para mulheres, garantindo folga dominical ao menos a cada 2 semanas.",
  COMMERCE_SUNDAY:
    "Lei 10.101/2000 (art. 6º, parágrafo único) — no comércio, o repouso semanal deve coincidir com o domingo ao menos uma vez a cada 3 semanas.",
  NIGHT_SHIFT:
    "CLT art. 73 e Lei 5.889/1973 — adicional noturno urbano (22h–05h, 20%, hora reduzida 52min30s) e rural (lavoura 21h–05h / pecuária 20h–04h, 25%).",
  OVERTIME:
    "CLT art. 59 e CF art. 7º, XVI — remuneração do serviço extraordinário superior em no mínimo 50% à hora normal, com reflexo no DSR (1/6).",
  ESCALA_12X36:
    "CLT art. 59-A e Portaria MTE 2.141/2026 — regime 12×36 exige descanso ininterrupto de 36h entre plantões.",
  TELEMARKETING:
    "EC 141/2026, NR-17 e Portaria MTE 2.141/2026 — redução escalonada para telemarketing: 36h/sem (7h12/dia), 34h/sem (6h48/dia em 16/12/2027) e 30h/sem (6h/dia em 16/12/2028).",
  SPECIAL_SHIFT:
    "Portaria MTE 2.141/2026 — jornadas especiais diferenciadas com apuração da média mensal de horas.",
  OUT_OF_BASE:
    "CLT art. 62 e Portaria MTE 2.141/2026 — empregados fora da base de controle de jornada (gestão/externos/teletrabalho por produção).",
  COMPENSATION:
    "CLT art. 59, §§ 2º e 6º, liminar nas ADIs 8.041 e 8.042 e Portaria MTE 2.041/2026 (retificada em 25/11/2026) — acordo de compensação de horas.",
} as const;

export type LegalBasisKey = keyof typeof LEGAL_BASIS;

export const RULE_SETS: Record<RulePeriodKey, RuleSet> = {
  PRE_2026: {
    period: "PRE_2026",
    label: "44h semanais (até 15/12/2026)",
    weeklyLimitHours: LABOR_CONFIG.weeklyLimitsHours.PRE_2026,
    weeklyLimitMinutes: LABOR_CONFIG.weeklyLimitsHours.PRE_2026 * 60,
    dailyLimitHours: LABOR_CONFIG.dailyLimits.standardHours,
    dailyLimitMinutes: LABOR_CONFIG.dailyLimits.standardMinutes,
    maxDailyWith8h24Minutes: LABOR_CONFIG.dailyLimits.standardMinutes,
    minWeeklyRestDays: 1,
    defaultDivisor: LABOR_CONFIG.divisors.PRE_2026,
  },
  TRANSITION_42: {
    period: "TRANSITION_42",
    label: "42h semanais (16/12/2026 a 15/12/2027)",
    weeklyLimitHours: LABOR_CONFIG.weeklyLimitsHours.TRANSITION_42,
    weeklyLimitMinutes: LABOR_CONFIG.weeklyLimitsHours.TRANSITION_42 * 60,
    dailyLimitHours: LABOR_CONFIG.dailyLimits.standardHours,
    dailyLimitMinutes: LABOR_CONFIG.dailyLimits.standardMinutes,
    maxDailyWith8h24Minutes: LABOR_CONFIG.dailyLimits.limit8h24Minutes,
    minWeeklyRestDays: 2,
    defaultDivisor: LABOR_CONFIG.divisors.TRANSITION_42,
  },
  FINAL_40: {
    period: "FINAL_40",
    label: "40h semanais (a partir de 16/12/2027)",
    weeklyLimitHours: LABOR_CONFIG.weeklyLimitsHours.FINAL_40,
    weeklyLimitMinutes: LABOR_CONFIG.weeklyLimitsHours.FINAL_40 * 60,
    dailyLimitHours: LABOR_CONFIG.dailyLimits.standardHours,
    dailyLimitMinutes: LABOR_CONFIG.dailyLimits.standardMinutes,
    maxDailyWith8h24Minutes: LABOR_CONFIG.dailyLimits.standardMinutes,
    minWeeklyRestDays: 2,
    defaultDivisor: LABOR_CONFIG.divisors.FINAL_40,
  },
};
