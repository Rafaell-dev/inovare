// Fonte única de verdade para tipos compartilhados entre Banco, Motor de Regras, Documentos e UI.

export type UserRole = "ADMIN" | "USER";

export type ActivityType = "GERAL" | "COMERCIO";

export type NightMode = "URBANO" | "RURAL_LAVOURA" | "RURAL_PECUARIA";

export type EmployeeRegime =
  | "COMUM"
  | "ESCALA_12X36"
  | "TELEMARKETING"
  | "JORNADA_ESPECIAL"
  | "FORA_DA_BASE";

export type RuleMode = "AUTO" | "PRE_2026" | "TRANSITION_42" | "FINAL_40";

export type ScheduleEntryType =
  | "WORK"
  | "OFF"
  | "HOLIDAY_OFF"
  | "VACATION"
  | "LEAVE";

// ===========================
// DTOs de Domínio (Prisma <-> UI)
// ===========================

export interface CompanyDTO {
  id: string;
  userId: string;
  name: string;
  cnpj: string;
  address: string;
  cityState: string;
  representativeName: string;
  representativeRole: string;
  activityType: ActivityType;
  extraHourPct: number;
  nightExtraPct: number;
  nightMode: NightMode;
  logoDataUrl: string | null;
}

export interface ShiftDTO {
  id: string;
  companyId: string;
  code: string;
  name: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  breakMinutes: number;
}

export interface EmployeeDTO {
  id: string;
  companyId: string;
  name: string;
  cpf: string;
  role: string;
  admissionDate: string; // YYYY-MM-DD ou ""
  salary: number;
  customWeeklyHours: number | null;
  defaultShiftId: string | null;
  isWoman: boolean;
  regime: EmployeeRegime;
}

export interface MonthConfigDTO {
  id?: string;
  companyId: string;
  yearMonth: string; // YYYY-MM
  ruleMode: RuleMode;
  allow8h24: boolean;
  hasCompensationAgreement: boolean;
  allowSpreadRest: boolean;
  customHolidays: string[]; // YYYY-MM-DD[]
  removedHolidays: string[]; // YYYY-MM-DD[]
}

export interface ScheduleEntryDTO {
  id?: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  type: ScheduleEntryType;
  shiftId: string | null;
  customStart: string | null;
  customEnd: string | null;
  customBreak: number | null;
}

export interface CompanyWorkspaceDTO {
  company: CompanyDTO;
  shifts: ShiftDTO[];
  employees: EmployeeDTO[];
  monthConfig: MonthConfigDTO;
  entries: ScheduleEntryDTO[];
  prevEntries: ScheduleEntryDTO[]; // últimos 6-7 dias do mês anterior para continuidade
}

export interface CompanyBackupJSON {
  version: number;
  exportedAt: string;
  company: Omit<CompanyDTO, "id" | "userId">;
  shifts: Array<Omit<ShiftDTO, "id" | "companyId"> & { legacyKey: string }>;
  employees: Array<
    Omit<EmployeeDTO, "id" | "companyId" | "defaultShiftId"> & {
      legacyKey: string;
      defaultShiftLegacyKey: string | null;
    }
  >;
  monthConfigs: Array<Omit<MonthConfigDTO, "id" | "companyId">>;
  entries: Array<
    Omit<ScheduleEntryDTO, "id" | "employeeId" | "shiftId"> & {
      employeeLegacyKey: string;
      shiftLegacyKey: string | null;
    }
  >;
}

// ===========================
// Motor de Regras Trabalhistas
// ===========================

export type RulePeriodKey = "PRE_2026" | "TRANSITION_42" | "FINAL_40";

export interface RuleSet {
  period: RulePeriodKey;
  label: string;
  weeklyLimitHours: number;
  weeklyLimitMinutes: number;
  dailyLimitHours: number;
  dailyLimitMinutes: number;
  maxDailyWith8h24Minutes: number;
  minWeeklyRestDays: number;
  defaultDivisor: number;
}

export type AlertSeverity = "error" | "warning" | "info";

export interface LaborAlert {
  id: string;
  code: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  dates: string[]; // DD/MM ou YYYY-MM-DD
  legalBasis: string;
}

export interface ShiftMetrics {
  clockMinutes: number;
  workedMinutes: number; // líquido (descontado intervalo)
  nightClockMinutes: number;
  nightReducedMinutes: number; // acréscimo da hora noturna reduzida
  effectiveWorkedMinutes: number; // com redução noturna quando aplicável (urbano)
  crossesMidnight: boolean;
}

export interface WeeklySummary {
  weekStart: string; // segunda YYYY-MM-DD
  weekEnd: string; // domingo YYYY-MM-DD
  workedMinutes: number;
  limitMinutes: number;
  overtimeMinutes: number;
  restDays: number;
  minRestDays: number;
  holidayOffDays: number;
  divisor: number;
}

export interface EmployeeMonthSummary {
  employeeId: string;
  totalWorkedMinutes: number;
  totalOffDays: number;
  totalHolidayOffDays: number;
  totalVacationDays: number;
  totalLeaveDays: number;
  totalOvertimeMinutes: number;
  totalNightMinutes: number;
  overtimeCost: number;
  nightCost: number;
  dsrReflexCost: number;
  totalExtraCost: number;
  alerts: LaborAlert[];
  weeklyBreakdown: WeeklySummary[];
}

export type OperatingDaysMode = "SEG_SEX" | "SEG_SAB" | "TODOS_DIAS";

export type GeneratorTarget = "ALL" | "EMPTY_ONLY";

export type EmployeePatternMode =
  | "5x2_SEG_SEX"
  | "5x2_SEG_DOM_ROT"
  | "6x1_DOM"
  | "12x36";

export type SimulatorPresetKey =
  | "6x1_44"
  | "5x2_8h24"
  | "5x2_8h"
  | "6x1_7h20"
  | "12x36"
  | "noturno_5x2";

export interface SimulatorDayInput {
  dayIndex: number; // 0..13 (0=Seg Sem1 ... 13=Dom Sem2)
  dayLabel: string; // "Seg", "Ter", ...
  week: 1 | 2;
  working: boolean;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}

export interface SimulatorOptions {
  rulePeriod: RulePeriodKey;
  allow8h24: boolean;
  hasCompensationAgreement: boolean;
  is12x36: boolean;
  isWoman: boolean;
  activityType: ActivityType;
  salary: number;
  extraHourPct: number;
  nightExtraPct: number;
  nightMode: NightMode;
}

export interface SimulatorWeekResult {
  week: 1 | 2;
  workedMinutes: number;
  limitMinutes: number;
  overtimeMinutes: number;
  restDays: number;
  nightMinutes: number;
}

export interface SimulatorResult {
  weeks: [SimulatorWeekResult, SimulatorWeekResult];
  totalOvertimeMinutes: number;
  totalNightMinutes: number;
  estimatedMonthlyExtraCost: number;
  alerts: LaborAlert[];
}

export interface HourlyPeriodRow {
  period: string;
  divisor: number;
  hourlyRate: number;
}

export interface HourlyCalculationResult {
  salary: number;
  customDivisor: number | null;
  rows: HourlyPeriodRow[];
}

export interface OvertimeCalculationResult {
  hourlyRate: number;
  extraHourlyRate: number;
  extraHoursTotal: number;
  dsrReflex: number;
  total: number;
}

export interface NightCalculationResult {
  hourlyRate: number;
  clockHours: number;
  reducedHours: number;
  nightBonusPerHour: number;
  nightTotal: number;
  dsrReflex: number;
  total: number;
}

export interface HolidayItem {
  date: string; // YYYY-MM-DD
  name: string;
  scope: "NACIONAL" | "CUSTOM";
}

// ===========================
// Gerador Dinâmico de Documentos
// ===========================

export type DocumentTemplateType =
  | "ADITIVO"
  | "COMPENSACAO"
  | "COMUNICADO"
  | "TERMO_CIENCIA";

export interface DocumentScheduleRow {
  daysLabel: string;
  startTime: string;
  breakRange: string;
  endTime: string;
  dailyHoursLabel: string;
}

export interface DocumentGeneratePayload {
  template: DocumentTemplateType;
  companyId: string;
  employeeId?: string | null;
  // Dados institucionais (sobrescrevem banco se editados no preview)
  cityState?: string;
  issueDate?: string; // YYYY-MM-DD
  effectiveDate?: string; // YYYY-MM-DD
  referenceMonth?: string; // YYYY-MM
  // Cláusulas condicionais
  optRevezamento: boolean;
  optMulher: boolean;
  opt8h24: boolean;
  opt8h24Basis: "STF" | "COLETIVA";
  collectiveAgreementNumber?: string;
  collectiveAgreementDate?: string; // YYYY-MM-DD
  opt12x36: boolean;
  // Overrides opcionais de tabela de horários (Aditivo)
  scheduleRows?: DocumentScheduleRow[];
  weeklyHours?: number;
  divisor?: number;
  // Campos do Acordo de Compensação
  compensationNoticeHours?: number;
  compensationNoticeMethod?: string;
  overtimePct?: number;
  agreementTerm?: string;
  terminationNoticeDays?: number;
  // Campos do Comunicado
  hrDepartment?: string;
  hrContact?: string;
  // Campos do Termo de Ciência
  deliveryDate?: string; // YYYY-MM-DD
  // Logomarca personalizada no cabeçalho
  useCustomLogo?: boolean;
  customLogoDataUrl?: string | null;
}

export interface DocumentsTabProps {
  company: CompanyDTO;
  shifts: ShiftDTO[];
  employees: EmployeeDTO[];
  monthConfig: MonthConfigDTO;
  yearMonth: string;
  onUpdateCompanyLogo?: (logoDataUrl: string | null) => Promise<void>;
}

// Dados institucionais oficiais Inovare Contabilidade
export const INOVARE_BRAND = {
  name: "Inovare Contabilidade e Consultoria",
  shortName: "Inovare Contabilidade",
  tagline: "Contabilidade humanizada para o crescimento do seu negócio",
  website: "www.inovaregaranhuns.com.br",
  email: "inovare@inovaregaranhuns.com.br",
  phones: "(87) 9 9916-6408 · (87) 9 9657-9695",
  address: "R. Gen. Manoel Rabêlo, 66 - A, Heliópolis, Garanhuns - PE · CEP 55.298-030",
  cnpj: "53.712.075/0001-61",
  colors: {
    primary: "#0D3B77",
    primaryDeep: "#092243",
    secondary: "#E4770C",
    flare: "#FE7001",
    muted: "#F1F5F9",
    mutedForeground: "#4C5E76",
    border: "#E1E8F0",
  },
} as const;
