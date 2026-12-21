import { describe, expect, it } from "vitest";
import type {
  CompanyDTO,
  EmployeeDTO,
  MonthConfigDTO,
  ScheduleEntryDTO,
  ShiftDTO,
} from "@/types/domain";
import {
  LABOR_CONFIG,
  LEGAL_BASIS,
  SIMULATOR_PRESETS,
  calculateEmployeeMonthSummary,
  calculateHourlyValues,
  calculateNightPay,
  calculateOvertime,
  calculateShiftMetrics,
  computeEasterUTC,
  formatMinutes,
  generateEmployeePattern,
  generateMonthProposal,
  getEffectiveDailyLimitMinutes,
  getEffectiveDivisor,
  getEffectiveWeeklyLimitMinutes,
  getHolidaysForMonth,
  getNationalHolidaysForYear,
  getRulePeriodForDate,
  getRulePeriodForWeek,
  isHolidayDate,
  simulateTwoWeeks,
  validateEmployeeMonth,
} from "../index";

const baseCompany: Pick<
  CompanyDTO,
  "activityType" | "extraHourPct" | "nightExtraPct" | "nightMode"
> = {
  activityType: "GERAL",
  extraHourPct: 50,
  nightExtraPct: 20,
  nightMode: "URBANO",
};

const baseShifts: ShiftDTO[] = [
  {
    id: "shift-m",
    companyId: "c1",
    code: "M",
    name: "Comercial 8h",
    startTime: "08:00",
    endTime: "17:00",
    breakMinutes: 60,
  },
  {
    id: "shift-824",
    companyId: "c1",
    code: "T",
    name: "Comercial 8h24",
    startTime: "08:00",
    endTime: "17:24",
    breakMinutes: 60,
  },
  {
    id: "shift-720",
    companyId: "c1",
    code: "S",
    name: "Comercial 7h20",
    startTime: "08:00",
    endTime: "16:20",
    breakMinutes: 60,
  },
  {
    id: "shift-n",
    companyId: "c1",
    code: "N",
    name: "Noturno",
    startTime: "22:00",
    endTime: "05:00",
    breakMinutes: 60,
  },
  {
    id: "shift-p",
    companyId: "c1",
    code: "P",
    name: "Plantão 12h",
    startTime: "07:00",
    endTime: "19:00",
    breakMinutes: 60,
  },
];

const makeEmployee = (overrides: Partial<EmployeeDTO> = {}): EmployeeDTO => ({
  id: "emp-1",
  companyId: "c1",
  name: "Ana Souza",
  cpf: "111.222.333-44",
  role: "Vendedora",
  admissionDate: "2024-03-01",
  salary: 2400,
  customWeeklyHours: null,
  defaultShiftId: "shift-m",
  isWoman: false,
  regime: "COMUM",
  ...overrides,
});

const makeMonthConfig = (
  overrides: Partial<MonthConfigDTO> = {},
): MonthConfigDTO => ({
  companyId: "c1",
  yearMonth: "2027-01",
  ruleMode: "AUTO",
  allow8h24: false,
  hasCompensationAgreement: false,
  allowSpreadRest: false,
  customHolidays: [],
  removedHolidays: [],
  ...overrides,
});

function buildWorkEntries(
  employeeId: string,
  dates: string[],
  shiftId: string,
): ScheduleEntryDTO[] {
  return dates.map((date) => ({
    employeeId,
    date,
    type: "WORK",
    shiftId,
    customStart: null,
    customEnd: null,
    customBreak: null,
  }));
}

describe("config e datas de corte", () => {
  it("transita corretamente entre 44h -> 42h -> 40h por data e por segunda-feira", () => {
    expect(LABOR_CONFIG.preCutoffEnd).toBe("2026-12-15");
    expect(LABOR_CONFIG.transitionStart).toBe("2026-12-16");
    expect(LABOR_CONFIG.finalStart).toBe("2027-12-16");

    expect(getRulePeriodForDate("2026-12-15", "AUTO")).toBe("PRE_2026");
    expect(getRulePeriodForDate("2026-12-16", "AUTO")).toBe("TRANSITION_42");
    expect(getRulePeriodForDate("2027-12-15", "AUTO")).toBe("TRANSITION_42");
    expect(getRulePeriodForDate("2027-12-16", "AUTO")).toBe("FINAL_40");

    expect(getRulePeriodForWeek("2026-12-07", "AUTO")).toBe("PRE_2026");
    expect(getRulePeriodForWeek("2026-12-14", "AUTO")).toBe("TRANSITION_42");
    expect(getRulePeriodForWeek("2027-12-06", "AUTO")).toBe("TRANSITION_42");
    expect(getRulePeriodForWeek("2027-12-13", "AUTO")).toBe("FINAL_40");
  });

  it("contém bases legais oficiais requeridas", () => {
    expect(LEGAL_BASIS.DIVISOR).toContain("EC 141/2026");
    expect(LEGAL_BASIS.DIVISOR).toContain("2.041/2026");
    expect(LEGAL_BASIS.CONSECUTIVE_DAYS).toContain("OJ 410");
    expect(LEGAL_BASIS.WOMAN_SUNDAY).toContain("386");
    expect(LEGAL_BASIS.COMMERCE_SUNDAY).toContain("10.101/2000");
    expect(LEGAL_BASIS.LIMIT_8H24).toContain("ADIs 8.041 e 8.042");
    expect(LEGAL_BASIS.ESCALA_12X36).toContain("2.141/2026");
  });
});

describe("divisores e limites efetivos", () => {
  it("aplica divisores 220 / 210 / 200 e proporcionais (36h->180, 30h->150)", () => {
    const comum = makeEmployee();
    expect(getEffectiveDivisor(comum, "2026-12-01", "AUTO")).toBe(220);
    expect(getEffectiveDivisor(comum, "2027-01-15", "AUTO")).toBe(210);
    expect(getEffectiveDivisor(comum, "2028-01-15", "AUTO")).toBe(200);

    const emp36 = makeEmployee({ customWeeklyHours: 36 });
    const emp30 = makeEmployee({ customWeeklyHours: 30 });
    expect(getEffectiveDivisor(emp36, "2027-01-15", "AUTO")).toBe(180);
    expect(getEffectiveDivisor(emp30, "2027-01-15", "AUTO")).toBe(150);

    const hourly = calculateHourlyValues(2400);
    expect(hourly.rows.map((r) => r.divisor)).toEqual([220, 210, 200]);
  });

  it("escalona telemarketing 36h -> 34h -> 30h corretamente", () => {
    const tm = makeEmployee({ regime: "TELEMARKETING" });

    expect(getEffectiveWeeklyLimitMinutes(tm, "2027-12-15", "AUTO")).toBe(36 * 60);
    expect(getEffectiveDailyLimitMinutes(tm, "2027-12-15", "AUTO", false)).toBe(432); // 7h12
    expect(getEffectiveDivisor(tm, "2027-12-15", "AUTO")).toBe(180);

    expect(getEffectiveWeeklyLimitMinutes(tm, "2027-12-16", "AUTO")).toBe(34 * 60);
    expect(getEffectiveDailyLimitMinutes(tm, "2027-12-16", "AUTO", false)).toBe(408); // 6h48
    expect(getEffectiveDivisor(tm, "2027-12-16", "AUTO")).toBe(170);

    expect(getEffectiveWeeklyLimitMinutes(tm, "2028-12-16", "AUTO")).toBe(30 * 60);
    expect(getEffectiveDailyLimitMinutes(tm, "2028-12-16", "AUTO", false)).toBe(360); // 6h00
    expect(getEffectiveDivisor(tm, "2028-12-16", "AUTO")).toBe(150);
  });
});

describe("cálculos de jornada, horas extras e adicional noturno", () => {
  it("caso de referência Ana Souza: R$ 2.400, jan/2027, divisor 210, 14h extras 50% = R$ 280,00 exato", () => {
    const ot = calculateOvertime(2400, 210, 14, 50);
    expect(ot.extraHoursTotal).toBe(240.0);
    expect(ot.dsrReflex).toBe(40.0);
    expect(ot.total).toBe(280.0);

    const ana = makeEmployee({ salary: 2400, isWoman: true });
    // Jan/2027: semanas terminando em 03/01, 10/01, 17/01, 24/01, 31/01.
    // Semana 04/01 a 10/01 (5x 8h + 2x 7h = 54h -> 12h extra) + semana 11/01 a 17/01 (44h -> 2h extra) = 14h extras.
    const entries: ScheduleEntryDTO[] = [
      // Semana 04/01..10/01: 6x 9h = 54h (42h limite -> 12h extra)
      ...["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"].map(
        (date): ScheduleEntryDTO => ({
          employeeId: ana.id,
          date,
          type: "WORK",
          shiftId: null,
          customStart: "08:00",
          customEnd: "18:00",
          customBreak: 60,
        }),
      ),
      { employeeId: ana.id, date: "2027-01-10", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      // Semana 11/01..17/01: 5x 8h + 1x 4h = 44h (42h limite -> 2h extra)
      ...["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"].map(
        (date): ScheduleEntryDTO => ({
          employeeId: ana.id,
          date,
          type: "WORK",
          shiftId: "shift-m",
          customStart: null,
          customEnd: null,
          customBreak: null,
        }),
      ),
      { employeeId: ana.id, date: "2027-01-16", type: "WORK", shiftId: null, customStart: "08:00", customEnd: "12:00", customBreak: 0 },
      { employeeId: ana.id, date: "2027-01-17", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
    ];

    const summary = calculateEmployeeMonthSummary(
      ana,
      entries,
      [],
      baseShifts,
      makeMonthConfig({ yearMonth: "2027-01" }),
      baseCompany,
    );

    expect(summary.totalOvertimeMinutes).toBe(14 * 60);
    expect(summary.overtimeCost).toBe(240.0);
    expect(summary.dsrReflexCost).toBe(40.0);
    expect(summary.totalExtraCost).toBe(280.0);
  });

  it("turno noturno urbano 22:00–05:00 com 60min de intervalo = 6h relógio -> 6h51 efetivas", () => {
    const metrics = calculateShiftMetrics("22:00", "05:00", 60, "URBANO");
    expect(metrics.crossesMidnight).toBe(true);
    expect(metrics.clockMinutes).toBe(420);
    expect(metrics.workedMinutes).toBe(360);
    expect(metrics.nightClockMinutes).toBe(360);
    expect(metrics.effectiveWorkedMinutes).toBe(411);
    expect(formatMinutes(metrics.effectiveWorkedMinutes)).toBe("6h51");

    const nightPay = calculateNightPay(2100, 210, 6, 20, "URBANO");
    expect(nightPay.reducedHours).toBeCloseTo(6 * (60 / 52.5), 5);
    expect(nightPay.nightTotal).toBeGreaterThan(0);
    expect(nightPay.dsrReflex).toBeGreaterThan(0);
  });
});

describe("validador trabalhista", () => {
  it("valida regra 8h24 com e sem allow8h24 no período 42h", () => {
    const emp = makeEmployee({ defaultShiftId: "shift-824" });
    const entries: ScheduleEntryDTO[] = [
      ...buildWorkEntries(
        emp.id,
        ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"],
        "shift-824",
      ),
      { employeeId: emp.id, date: "2027-01-09", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: emp.id, date: "2027-01-10", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
    ];

    const alertsWithout = validateEmployeeMonth(
      emp,
      entries,
      [],
      baseShifts,
      makeMonthConfig({ allow8h24: false }),
      baseCompany,
    );
    expect(alertsWithout.some((a) => a.code === "DAILY_LIMIT_8H24_FLAG")).toBe(true);

    const alertsWith = validateEmployeeMonth(
      emp,
      entries,
      [],
      baseShifts,
      makeMonthConfig({ allow8h24: true }),
      baseCompany,
    );
    expect(alertsWith.some((a) => a.code === "DAILY_LIMIT_8H24_FLAG")).toBe(false);
    expect(alertsWith.length).toBe(0);
  });

  it("exige folga dominical para mulher a cada 2 semanas (CLT art. 386)", () => {
    const woman = makeEmployee({ isWoman: true });
    const entries: ScheduleEntryDTO[] = [
      { employeeId: woman.id, date: "2027-01-03", type: "WORK", shiftId: "shift-m", customStart: null, customEnd: null, customBreak: null },
      { employeeId: woman.id, date: "2027-01-10", type: "WORK", shiftId: "shift-m", customStart: null, customEnd: null, customBreak: null },
    ];

    const alerts = validateEmployeeMonth(
      woman,
      entries,
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(alerts.some((a) => a.code === "WOMAN_SUNDAY_REST")).toBe(true);
  });

  it("exige folga dominical no comércio a cada 3 semanas (Lei 10.101/2000)", () => {
    const man = makeEmployee({ isWoman: false });
    const entries: ScheduleEntryDTO[] = [
      { employeeId: man.id, date: "2027-01-03", type: "WORK", shiftId: "shift-m", customStart: null, customEnd: null, customBreak: null },
      { employeeId: man.id, date: "2027-01-10", type: "WORK", shiftId: "shift-m", customStart: null, customEnd: null, customBreak: null },
      { employeeId: man.id, date: "2027-01-17", type: "WORK", shiftId: "shift-m", customStart: null, customEnd: null, customBreak: null },
    ];

    const alerts = validateEmployeeMonth(
      man,
      entries,
      [],
      baseShifts,
      makeMonthConfig(),
      { ...baseCompany, activityType: "COMERCIO" },
    );
    expect(alerts.some((a) => a.code === "COMMERCE_SUNDAY_REST")).toBe(true);
  });

  it("detecta mais de 6 dias consecutivos (OJ 410) e isenta FORA_DA_BASE", () => {
    const dates = [
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-09",
      "2027-01-10",
    ];
    const emp = makeEmployee();
    const entries = buildWorkEntries(emp.id, dates, "shift-m");

    const alerts = validateEmployeeMonth(
      emp,
      entries,
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(alerts.some((a) => a.code === "MAX_CONSECUTIVE_DAYS")).toBe(true);

    const outOfBase = makeEmployee({ regime: "FORA_DA_BASE" });
    const outAlerts = validateEmployeeMonth(
      outOfBase,
      buildWorkEntries(outOfBase.id, dates, "shift-m"),
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(outAlerts.length).toBe(0);
  });

  it("detecta interjornada inferior a 11h e inferior a 35h com 1 folga", () => {
    const emp = makeEmployee();
    const entries: ScheduleEntryDTO[] = [
      // Dia 4 sai 23:00, dia 5 entra 08:00 -> 9h (<11h)
      { employeeId: emp.id, date: "2027-01-04", type: "WORK", shiftId: null, customStart: "14:00", customEnd: "23:00", customBreak: 60 },
      { employeeId: emp.id, date: "2027-01-05", type: "WORK", shiftId: null, customStart: "08:00", customEnd: "17:00", customBreak: 60 },
      // Dia 6 sai 23:00, dia 7 folga, dia 8 entra 08:00 -> 33h (<35h)
      { employeeId: emp.id, date: "2027-01-06", type: "WORK", shiftId: null, customStart: "14:00", customEnd: "23:00", customBreak: 60 },
      { employeeId: emp.id, date: "2027-01-07", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: emp.id, date: "2027-01-08", type: "WORK", shiftId: null, customStart: "08:00", customEnd: "17:00", customBreak: 60 },
    ];

    const alerts = validateEmployeeMonth(
      emp,
      entries,
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(alerts.some((a) => a.code === "INTERJORNADA_11H")).toBe(true);
    expect(alerts.some((a) => a.code === "INTERJORNADA_35H")).toBe(true);
  });

  it("valida 12×36 regular sem erros e alerta 2 plantões seguidos", () => {
    const vigilante = makeEmployee({
      regime: "ESCALA_12X36",
      defaultShiftId: "shift-p",
    });

    const validEntries: ScheduleEntryDTO[] = [
      { employeeId: vigilante.id, date: "2027-01-04", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-05", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-06", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-07", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-08", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-09", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-10", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
    ];

    const validAlerts = validateEmployeeMonth(
      vigilante,
      validEntries,
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(validAlerts.filter((a) => a.severity === "error")).toHaveLength(0);

    const invalidEntries: ScheduleEntryDTO[] = [
      { employeeId: vigilante.id, date: "2027-01-04", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-05", type: "WORK", shiftId: "shift-p", customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-06", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
      { employeeId: vigilante.id, date: "2027-01-07", type: "OFF", shiftId: null, customStart: null, customEnd: null, customBreak: null },
    ];
    const invalidAlerts = validateEmployeeMonth(
      vigilante,
      invalidEntries,
      [],
      baseShifts,
      makeMonthConfig(),
      baseCompany,
    );
    expect(invalidAlerts.some((a) => a.code === "ESCALA_12X36_CONSECUTIVE")).toBe(true);
  });
});

describe("simulador de duas semanas", () => {
  it("expõe os 6 presets e simula 5x2 8h24 e noturno corretamente", () => {
    expect(Object.keys(SIMULATOR_PRESETS)).toEqual([
      "6x1_44",
      "5x2_8h24",
      "5x2_8h",
      "6x1_7h20",
      "12x36",
      "noturno_5x2",
    ]);

    const res824 = simulateTwoWeeks(SIMULATOR_PRESETS["5x2_8h24"].days, {
      rulePeriod: "TRANSITION_42",
      allow8h24: true,
      hasCompensationAgreement: true,
      is12x36: false,
      isWoman: false,
      activityType: "GERAL",
      salary: 2100,
      extraHourPct: 50,
      nightExtraPct: 20,
      nightMode: "URBANO",
    });
    expect(res824.totalOvertimeMinutes).toBe(0);
    expect(res824.alerts.filter((a) => a.severity === "error")).toHaveLength(0);

    const resNight = simulateTwoWeeks(SIMULATOR_PRESETS.noturno_5x2.days, {
      rulePeriod: "FINAL_40",
      allow8h24: false,
      hasCompensationAgreement: false,
      is12x36: false,
      isWoman: false,
      activityType: "GERAL",
      salary: 2000,
      extraHourPct: 50,
      nightExtraPct: 20,
      nightMode: "URBANO",
    });
    expect(resNight.totalNightMinutes).toBe(360 * 10);
    expect(resNight.estimatedMonthlyExtraCost).toBeGreaterThan(0);
  });
});

describe("feriados nacionais", () => {
  it("calcula Páscoa, Sexta-feira Santa e Corpus Christi de 2027", () => {
    expect(computeEasterUTC(2027)).toBe("2027-03-28");
    const holidays2027 = getNationalHolidaysForYear(2027);
    expect(holidays2027).toHaveLength(11);
    expect(isHolidayDate("2027-03-26", holidays2027)).toBe(true); // Sexta-feira Santa
    expect(isHolidayDate("2027-05-27", holidays2027)).toBe(true); // Corpus Christi
    expect(isHolidayDate("2027-11-20", holidays2027)).toBe(true); // Consciência Negra

    const may2027 = getHolidaysForMonth("2027-05", ["2027-05-10"], ["2027-05-01"]);
    expect(may2027.map((h) => h.date)).toEqual(["2027-05-10", "2027-05-27"]);
  });
});

describe("gerador automático de escalas", () => {
  it("gera escala mensal para equipe mista no comércio sem erros críticos", () => {
    const team: EmployeeDTO[] = [
      makeEmployee({ id: "e1", name: "Ana", isWoman: true, defaultShiftId: "shift-m" }),
      makeEmployee({ id: "e2", name: "Bruno", isWoman: false, defaultShiftId: "shift-m" }),
      makeEmployee({ id: "e3", name: "Carla", isWoman: true, regime: "ESCALA_12X36", defaultShiftId: "shift-p" }),
    ];
    const company = { ...baseCompany, activityType: "COMERCIO" as const };
    const monthConfig = makeMonthConfig({ yearMonth: "2027-01", ruleMode: "AUTO" });

    const generated = generateMonthProposal({
      yearMonth: "2027-01",
      operatingDays: "TODOS_DIAS",
      target: "ALL",
      employees: team,
      shifts: baseShifts,
      existingEntries: [],
      prevMonthEntries: [],
      monthConfig,
      company,
    });

    for (const emp of team) {
      const empEntries = generated.filter((e) => e.employeeId === emp.id);
      expect(empEntries).toHaveLength(31);
      const alerts = validateEmployeeMonth(
        emp,
        empEntries,
        [],
        baseShifts,
        monthConfig,
        company,
      );
      expect(alerts.filter((a) => a.severity === "error")).toEqual([]);
    }

    // 01/01/2027 (feriado nacional) deve estar marcado como HOLIDAY_OFF ou OFF.
    const jan1 = generated.filter((e) => e.date === "2027-01-01");
    expect(jan1.every((e) => e.type === "HOLIDAY_OFF" || e.type === "OFF")).toBe(true);
  });

  it("preserva férias/afastamentos e aplica padrão individual", () => {
    const emp = makeEmployee({ id: "e1", defaultShiftId: "shift-m" });
    const monthConfig = makeMonthConfig({ yearMonth: "2027-01" });
    const vacationEntry: ScheduleEntryDTO = {
      employeeId: "e1",
      date: "2027-01-05",
      type: "VACATION",
      shiftId: null,
      customStart: null,
      customEnd: null,
      customBreak: null,
    };

    const proposal = generateMonthProposal({
      yearMonth: "2027-01",
      operatingDays: "SEG_SEX",
      target: "ALL",
      employees: [emp],
      shifts: baseShifts,
      existingEntries: [vacationEntry],
      prevMonthEntries: [],
      monthConfig,
      company: baseCompany,
    });
    expect(proposal.find((e) => e.date === "2027-01-05")?.type).toBe("VACATION");

    const pattern = generateEmployeePattern({
      employee: emp,
      yearMonth: "2027-01",
      pattern: "5x2_SEG_SEX",
      startDay: 0,
      defaultShiftId: "shift-m",
      holidayDates: ["2027-01-01"],
    });
    expect(pattern.find((e) => e.date === "2027-01-01")?.type).toBe("HOLIDAY_OFF");
    expect(pattern.find((e) => e.date === "2027-01-02")?.type).toBe("OFF");
    expect(pattern.find((e) => e.date === "2027-01-04")?.type).toBe("WORK");
  });
});
