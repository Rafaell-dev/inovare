"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  CalendarDays,
  FlaskConical,
  Calculator,
  Scale,
  FileText,
  Printer,
  LogOut,
  Menu,
  X,
  Building2,
  Users,
  Grid3X3,
  UserCheck,
  ShieldCheck,
  Loader2,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CompanyBar } from "@/components/schedule/company-bar";
import {
  CompanyModal,
  type CompanyFormValues,
} from "@/components/schedule/company-modal";
import {
  ShiftsManager,
  type ShiftFormValues,
} from "@/components/schedule/shifts-manager";
import {
  EmployeesManager,
  type EmployeeFormValues,
} from "@/components/schedule/employees-manager";
import { MonthConfigAndGenerator } from "@/components/schedule/month-config-and-generator";
import { MonthGrid, type BrushMode } from "@/components/schedule/month-grid";
import { EmployeeDetailView } from "@/components/schedule/employee-detail-view";
import { SimulatorTab } from "@/components/simulator/simulator-tab";
import { CalculatorTab } from "@/components/calculator/calculator-tab";
import { ChangesTab } from "@/components/changes/changes-tab";
import { DocumentsTab } from "@/components/documents/documents-tab";
import { PrintViews, type PrintMode } from "@/components/print/print-views";
import {
  generateEmployeePattern,
  generateMonthProposal,
  getHolidaysForMonth,
  getRulePeriodForDate,
  getRuleSetForPeriod,
} from "@/core/labor-rules";
import { cn, getPrevYearMonth } from "@/lib/utils";
import {
  INOVARE_BRAND,
  type ActivityType,
  type CompanyBackupJSON,
  type CompanyDTO,
  type CompanyWorkspaceDTO,
  type EmployeeDTO,
  type EmployeePatternMode,
  type GeneratorTarget,
  type MonthConfigDTO,
  type NightMode,
  type OperatingDaysMode,
  type ScheduleEntryDTO,
  type ShiftDTO,
} from "@/types/domain";

export type MainTabKey =
  | "SCHEDULE"
  | "SIMULATOR"
  | "CALCULATOR"
  | "CHANGES"
  | "DOCUMENTS";

export type ScheduleSubTabKey = "SETUP" | "GRID" | "EMPLOYEE";

export interface DashboardShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "USER";
  };
  initialCompanies: CompanyDTO[];
  initialWorkspace: CompanyWorkspaceDTO;
  // Handlers assíncronos opcionais (conectados às Server Actions em src/actions/ na Fase 3)
  onLoadWorkspace?: (
    companyId: string,
    yearMonth: string
  ) => Promise<CompanyWorkspaceDTO>;
  onCreateCompany?: (values: CompanyFormValues) => Promise<CompanyWorkspaceDTO>;
  onSaveCompany?: (
    companyId: string,
    values: Partial<CompanyDTO>
  ) => Promise<CompanyDTO>;
  onDeleteCompany?: (companyId: string) => Promise<void>;
  onSaveShift?: (
    companyId: string,
    values: ShiftFormValues
  ) => Promise<ShiftDTO>;
  onDeleteShift?: (shiftId: string) => Promise<void>;
  onSaveEmployee?: (
    companyId: string,
    values: EmployeeFormValues
  ) => Promise<EmployeeDTO>;
  onDeleteEmployee?: (employeeId: string) => Promise<void>;
  onSaveMonthConfig?: (config: MonthConfigDTO) => Promise<MonthConfigDTO>;
  onSaveEntry?: (entry: ScheduleEntryDTO) => Promise<ScheduleEntryDTO>;
  onBulkSaveEntries?: (
    companyId: string,
    yearMonth: string,
    entries: ScheduleEntryDTO[],
    replaceAll?: boolean
  ) => Promise<ScheduleEntryDTO[]>;
  onDeleteEntry?: (employeeId: string, date: string) => Promise<void>;
  onClearMonth?: (companyId: string, yearMonth: string) => Promise<void>;
  onCopyPrevMonth?: (
    companyId: string,
    yearMonth: string
  ) => Promise<ScheduleEntryDTO[]>;
  onSaveCalcSettings?: (
    companyId: string,
    settings: {
      extraHourPct: number;
      nightExtraPct: number;
      nightMode: NightMode;
    }
  ) => Promise<CompanyDTO>;
  onExportBackup?: (companyId: string) => Promise<CompanyBackupJSON>;
  onImportBackup?: (backup: CompanyBackupJSON) => Promise<CompanyWorkspaceDTO>;
}

const NAV_ITEMS: Array<{
  key: MainTabKey;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "SCHEDULE",
    label: "Escala da Equipe",
    subtitle: "Turnos, grade mensal e alertas",
    icon: CalendarDays,
  },
  {
    key: "SIMULATOR",
    label: "Simulador",
    subtitle: "Teste 2 semanas com custos",
    icon: FlaskConical,
  },
  {
    key: "CALCULATOR",
    label: "Cálculos",
    subtitle: "Hora, HE e noturno",
    icon: Calculator,
  },
  {
    key: "CHANGES",
    label: "Mudanças",
    subtitle: "EC 141/2026 & MTE 2.141",
    icon: Scale,
  },
  {
    key: "DOCUMENTS",
    label: "Documentos",
    subtitle: "Aditivos e acordos DOCX",
    icon: FileText,
  },
];

const SCHEDULE_SUBTABS: Array<{
  key: ScheduleSubTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "SETUP", label: "Turnos e funcionários", icon: Users },
  { key: "GRID", label: "Escala do mês", icon: Grid3X3 },
  { key: "EMPLOYEE", label: "Escala por funcionário", icon: UserCheck },
];

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function DashboardShell({
  user,
  initialCompanies,
  initialWorkspace,
  onLoadWorkspace,
  onCreateCompany,
  onSaveCompany,
  onDeleteCompany,
  onSaveShift,
  onDeleteShift,
  onSaveEmployee,
  onDeleteEmployee,
  onSaveMonthConfig,
  onSaveEntry,
  onBulkSaveEntries,
  onDeleteEntry,
  onClearMonth,
  onCopyPrevMonth,
  onSaveCalcSettings,
  onExportBackup,
  onImportBackup,
}: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState<MainTabKey>("SCHEDULE");
  const [scheduleSubTab, setScheduleSubTab] =
    useState<ScheduleSubTabKey>("GRID");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [companies, setCompanies] = useState<CompanyDTO[]>(initialCompanies);
  const [company, setCompany] = useState<CompanyDTO>(initialWorkspace.company);
  const [shifts, setShifts] = useState<ShiftDTO[]>(initialWorkspace.shifts);
  const [employees, setEmployees] = useState<EmployeeDTO[]>(
    initialWorkspace.employees
  );
  const [monthConfig, setMonthConfig] = useState<MonthConfigDTO>(
    initialWorkspace.monthConfig
  );
  const [entries, setEntries] = useState<ScheduleEntryDTO[]>(
    initialWorkspace.entries
  );
  const [prevEntries, setPrevEntries] = useState<ScheduleEntryDTO[]>(
    initialWorkspace.prevEntries
  );
  const [yearMonth, setYearMonth] = useState<string>(
    initialWorkspace.monthConfig.yearMonth
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    initialWorkspace.employees[0]?.id ?? null
  );

  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [companyModalMode, setCompanyModalMode] = useState<"create" | "edit">(
    "create"
  );
  const [printMode, setPrintMode] = useState<PrintMode>(null);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);

  const activeRuleSet = useMemo(() => {
    const period = getRulePeriodForDate(
      `${yearMonth}-15`,
      monthConfig.ruleMode
    );
    return getRuleSetForPeriod(period);
  }, [yearMonth, monthConfig.ruleMode]);

  const activePeriodHoursBadge = `${activeRuleSet.weeklyLimitHours}h`;

  const applyWorkspace = useCallback((ws: CompanyWorkspaceDTO) => {
    setCompany(ws.company);
    setShifts(ws.shifts);
    setEmployees(ws.employees);
    setMonthConfig(ws.monthConfig);
    setEntries(ws.entries);
    setPrevEntries(ws.prevEntries);
    setYearMonth(ws.monthConfig.yearMonth);
    setSelectedEmployeeId(ws.employees[0]?.id ?? null);
  }, []);

  const triggerPrint = useCallback((mode: Exclude<PrintMode, null>) => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  useEffect(() => {
    const handleAfterPrint = () => setPrintMode(null);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  // ===== Empresa =====
  async function handleSelectCompany(companyId: string) {
    if (companyId === company.id) return;
    if (onLoadWorkspace) {
      setIsLoadingWorkspace(true);
      try {
        const ws = await onLoadWorkspace(companyId, yearMonth);
        applyWorkspace(ws);
        toast.success(`Empresa alterada para ${ws.company.name}`);
      } catch {
        toast.error("Não foi possível carregar os dados desta empresa.");
      } finally {
        setIsLoadingWorkspace(false);
      }
      return;
    }
    const found = companies.find((c) => c.id === companyId);
    if (found) {
      setCompany(found);
      toast.info(`Empresa selecionada: ${found.name}`);
    }
  }

  async function handleCompanyModalSubmit(values: CompanyFormValues) {
    try {
      if (companyModalMode === "create") {
        if (onCreateCompany) {
          const ws = await onCreateCompany(values);
          setCompanies((prev) => [...prev, ws.company]);
          applyWorkspace(ws);
        } else {
          const created: CompanyDTO = {
            id: makeLocalId("comp"),
            userId: user.id,
            ...values,
            extraHourPct: 50,
            nightExtraPct: 20,
            nightMode: "URBANO",
            logoDataUrl: values.logoDataUrl ?? null,
          };
          setCompanies((prev) => [...prev, created]);
          applyWorkspace({
            company: created,
            shifts: [],
            employees: [],
            monthConfig: {
              companyId: created.id,
              yearMonth,
              ruleMode: "AUTO",
              allow8h24: false,
              hasCompensationAgreement: false,
              allowSpreadRest: false,
              customHolidays: [],
              removedHolidays: [],
            },
            entries: [],
            prevEntries: [],
          });
        }
        toast.success("Empresa criada com sucesso!");
      } else {
        if (onSaveCompany) {
          const updated = await onSaveCompany(company.id, values);
          setCompany(updated);
          setCompanies((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c))
          );
        } else {
          const updated: CompanyDTO = { ...company, ...values };
          setCompany(updated);
          setCompanies((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c))
          );
        }
        toast.success("Dados da empresa atualizados!");
      }
    } catch {
      toast.error("Erro ao salvar dados da empresa.");
    }
  }

  async function handleDeleteCompany() {
    if (companies.length <= 1) {
      toast.warning("É necessário manter ao menos uma empresa cadastrada.");
      return;
    }
    const confirmed = window.confirm(
      `Deseja realmente excluir "${company.name}" e todas as suas escalas? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    try {
      const removedId = company.id;
      if (onDeleteCompany) {
        await onDeleteCompany(removedId);
      }
      const remaining = companies.filter((c) => c.id !== removedId);
      setCompanies(remaining);
      const next = remaining[0];
      if (next && onLoadWorkspace) {
        const ws = await onLoadWorkspace(next.id, yearMonth);
        applyWorkspace(ws);
      } else if (next) {
        setCompany(next);
      }
      toast.success("Empresa excluída.");
    } catch {
      toast.error("Não foi possível excluir a empresa.");
    }
  }

  async function handleChangeActivityType(activityType: ActivityType) {
    try {
      if (onSaveCompany) {
        const updated = await onSaveCompany(company.id, { activityType });
        setCompany(updated);
        setCompanies((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      } else {
        const updated = { ...company, activityType };
        setCompany(updated);
        setCompanies((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      }
      toast.success(
        activityType === "COMERCIO"
          ? "Atividade ajustada para Comércio (Lei 10.101/2000)."
          : "Atividade ajustada para Geral."
      );
    } catch {
      toast.error("Erro ao atualizar atividade da empresa.");
    }
  }

  // ===== Mês & Config =====
  async function handleChangeYearMonth(nextYm: string) {
    if (nextYm === yearMonth) return;
    if (onLoadWorkspace) {
      setIsLoadingWorkspace(true);
      try {
        const ws = await onLoadWorkspace(company.id, nextYm);
        applyWorkspace(ws);
      } catch {
        toast.error("Não foi possível carregar este mês.");
      } finally {
        setIsLoadingWorkspace(false);
      }
      return;
    }
    setYearMonth(nextYm);
    setMonthConfig((prev) => ({ ...prev, yearMonth: nextYm }));
    setEntries([]);
  }

  async function handleUpdateMonthConfig(patch: Partial<MonthConfigDTO>) {
    const nextConfig: MonthConfigDTO = {
      ...monthConfig,
      ...patch,
      companyId: company.id,
      yearMonth,
    };
    setMonthConfig(nextConfig);
    if (onSaveMonthConfig) {
      try {
        const saved = await onSaveMonthConfig(nextConfig);
        setMonthConfig(saved);
      } catch {
        toast.error("Erro ao salvar configuração do mês.");
      }
    }
  }

  async function handleToggleHoliday(date: string, isCurrentlyHoliday: boolean) {
    const customSet = new Set(monthConfig.customHolidays);
    const removedSet = new Set(monthConfig.removedHolidays);

    if (isCurrentlyHoliday) {
      customSet.delete(date);
      removedSet.add(date);
      toast.info(`Feriado removido em ${date.slice(8, 10)}/${date.slice(5, 7)}`);
    } else {
      removedSet.delete(date);
      customSet.add(date);
      toast.success(
        `Feriado marcado em ${date.slice(8, 10)}/${date.slice(5, 7)}`
      );
    }

    await handleUpdateMonthConfig({
      customHolidays: Array.from(customSet).sort(),
      removedHolidays: Array.from(removedSet).sort(),
    });
  }

  // ===== Turnos =====
  async function handleSaveShift(values: ShiftFormValues) {
    try {
      if (onSaveShift) {
        const saved = await onSaveShift(company.id, values);
        setShifts((prev) =>
          values.id
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [...prev, saved]
        );
      } else {
        const saved: ShiftDTO = values.id
          ? {
              id: values.id,
              companyId: company.id,
              code: values.code,
              name: values.name,
              startTime: values.startTime,
              endTime: values.endTime,
              breakMinutes: values.breakMinutes,
            }
          : {
              id: makeLocalId("shift"),
              companyId: company.id,
              code: values.code,
              name: values.name,
              startTime: values.startTime,
              endTime: values.endTime,
              breakMinutes: values.breakMinutes,
            };
        setShifts((prev) =>
          values.id
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [...prev, saved]
        );
      }
      toast.success(values.id ? "Turno atualizado!" : "Turno adicionado!");
    } catch {
      toast.error("Não foi possível salvar o turno.");
    }
  }

  async function handleDeleteShift(shiftId: string) {
    const confirmed = window.confirm(
      "Excluir este turno? Funcionários que o usam ficarão sem turno padrão."
    );
    if (!confirmed) return;
    try {
      if (onDeleteShift) {
        await onDeleteShift(shiftId);
      }
      setShifts((prev) => prev.filter((s) => s.id !== shiftId));
      setEmployees((prev) =>
        prev.map((e) =>
          e.defaultShiftId === shiftId ? { ...e, defaultShiftId: null } : e
        )
      );
      toast.success("Turno excluído.");
    } catch {
      toast.error("Erro ao excluir turno.");
    }
  }

  // ===== Funcionários =====
  async function handleSaveEmployee(values: EmployeeFormValues) {
    try {
      if (onSaveEmployee) {
        const saved = await onSaveEmployee(company.id, values);
        setEmployees((prev) =>
          values.id
            ? prev.map((e) => (e.id === saved.id ? saved : e))
            : [...prev, saved]
        );
        if (!selectedEmployeeId) setSelectedEmployeeId(saved.id);
      } else {
        const saved: EmployeeDTO = {
          id: values.id ?? makeLocalId("emp"),
          companyId: company.id,
          name: values.name,
          cpf: values.cpf,
          role: values.role,
          admissionDate: values.admissionDate,
          salary: values.salary,
          customWeeklyHours: values.customWeeklyHours,
          defaultShiftId: values.defaultShiftId,
          isWoman: values.isWoman,
          regime: values.regime,
        };
        setEmployees((prev) =>
          values.id
            ? prev.map((e) => (e.id === saved.id ? saved : e))
            : [...prev, saved]
        );
        if (!selectedEmployeeId) setSelectedEmployeeId(saved.id);
      }
      toast.success(
        values.id ? "Funcionário atualizado!" : "Funcionário adicionado!"
      );
    } catch {
      toast.error("Erro ao salvar funcionário.");
    }
  }

  async function handleDeleteEmployee(employeeId: string) {
    const confirmed = window.confirm(
      "Excluir este funcionário e todas as suas marcações de escala?"
    );
    if (!confirmed) return;
    try {
      if (onDeleteEmployee) {
        await onDeleteEmployee(employeeId);
      }
      setEmployees((prev) => {
        const next = prev.filter((e) => e.id !== employeeId);
        if (selectedEmployeeId === employeeId) {
          setSelectedEmployeeId(next[0]?.id ?? null);
        }
        return next;
      });
      setEntries((prev) => prev.filter((en) => en.employeeId !== employeeId));
      toast.success("Funcionário excluído.");
    } catch {
      toast.error("Erro ao excluir funcionário.");
    }
  }

  // ===== Marcações da escala =====
  const handleSaveEntry = useCallback(
    (entry: ScheduleEntryDTO) => {
      setEntries((prev) => {
        const idx = prev.findIndex(
          (e) => e.employeeId === entry.employeeId && e.date === entry.date
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = entry;
          return next;
        }
        return [...prev, entry];
      });
      if (onSaveEntry) {
        onSaveEntry(entry).catch(() => {
          toast.error("Não foi possível salvar a alteração no servidor.");
        });
      }
    },
    [onSaveEntry]
  );

  const handleDeleteEntry = useCallback(
    (employeeId: string, date: string) => {
      setEntries((prev) =>
        prev.filter((e) => !(e.employeeId === employeeId && e.date === date))
      );
      if (onDeleteEntry) {
        onDeleteEntry(employeeId, date).catch(() => {
          toast.error("Não foi possível apagar a marcação no servidor.");
        });
      }
    },
    [onDeleteEntry]
  );

  const handlePaintCell = useCallback(
    (employeeId: string, date: string, brush: BrushMode) => {
      if (brush.kind === "ERASE") {
        handleDeleteEntry(employeeId, date);
        return;
      }
      if (brush.kind === "SHIFT") {
        handleSaveEntry({
          employeeId,
          date,
          type: "WORK",
          shiftId: brush.shiftId,
          customStart: null,
          customEnd: null,
          customBreak: null,
        });
        return;
      }
      handleSaveEntry({
        employeeId,
        date,
        type: brush.kind,
        shiftId: null,
        customStart: null,
        customEnd: null,
        customBreak: null,
      });
    },
    [handleDeleteEntry, handleSaveEntry]
  );

  async function handleGenerateProposal(
    operatingDays: OperatingDaysMode,
    target: GeneratorTarget
  ) {
    if (employees.length === 0) {
      toast.warning("Cadastre ao menos um funcionário primeiro.");
      return;
    }
    const proposal = generateMonthProposal({
      yearMonth,
      operatingDays,
      target,
      employees,
      shifts,
      existingEntries: entries,
      prevMonthEntries: prevEntries,
      monthConfig,
      company,
    });

    setEntries(proposal);
    if (onBulkSaveEntries) {
      try {
        const saved = await onBulkSaveEntries(
          company.id,
          yearMonth,
          proposal,
          target === "ALL"
        );
        setEntries(saved);
      } catch {
        toast.error("Erro ao gravar proposta no servidor.");
        return;
      }
    }
    toast.success("Proposta de escala gerada com sucesso!");
  }

  async function handleApplyEmployeePattern(
    employeeId: string,
    pattern: EmployeePatternMode,
    startDay: number
  ) {
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) return;

    const holidays = getHolidaysForMonth(
      yearMonth,
      monthConfig.customHolidays,
      monthConfig.removedHolidays
    );
    const patternEntries = generateEmployeePattern({
      employee: emp,
      yearMonth,
      pattern,
      startDay,
      defaultShiftId: emp.defaultShiftId ?? shifts[0]?.id ?? null,
      holidayDates: holidays.map((h) => h.date),
    });

    const merged = [
      ...entries.filter((e) => e.employeeId !== employeeId),
      ...patternEntries,
    ];
    setEntries(merged);

    if (onBulkSaveEntries) {
      try {
        const saved = await onBulkSaveEntries(
          company.id,
          yearMonth,
          patternEntries,
          false
        );
        setEntries(saved);
      } catch {
        toast.error("Erro ao salvar padrão do funcionário.");
        return;
      }
    }
    toast.success(`Padrão aplicado para ${emp.name}!`);
  }

  async function handleCopyPrevMonth() {
    if (onCopyPrevMonth) {
      try {
        const copied = await onCopyPrevMonth(company.id, yearMonth);
        setEntries(copied);
        toast.success(`Escala copiada de ${getPrevYearMonth(yearMonth)}!`);
      } catch {
        toast.error("Não foi possível copiar o mês anterior.");
      }
      return;
    }
    toast.info("Conecte a Server Action para copiar registros do mês anterior.");
  }

  async function handleClearMonth() {
    const confirmed = window.confirm(
      `Apagar todas as marcações de ${company.name} no mês ${yearMonth}?`
    );
    if (!confirmed) return;
    setEntries([]);
    if (onClearMonth) {
      try {
        await onClearMonth(company.id, yearMonth);
      } catch {
        toast.error("Erro ao limpar o mês.");
        return;
      }
    }
    toast.success("Marcações do mês removidas.");
  }

  // ===== Cálculos =====
  async function handleSaveCalcSettings(settings: {
    extraHourPct: number;
    nightExtraPct: number;
    nightMode: NightMode;
  }) {
    try {
      if (onSaveCalcSettings) {
        const updated = await onSaveCalcSettings(company.id, settings);
        setCompany(updated);
        setCompanies((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      } else {
        const updated = { ...company, ...settings };
        setCompany(updated);
        setCompanies((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      }
      toast.success("Percentuais salvos na empresa!");
    } catch {
      toast.error("Erro ao salvar percentuais.");
    }
  }

  // ===== Backup JSON =====
  async function handleExportBackup() {
    try {
      let payload: CompanyBackupJSON;
      if (onExportBackup) {
        payload = await onExportBackup(company.id);
      } else {
        const shiftKeyById = new Map(shifts.map((s) => [s.id, s.code]));
        const empKeyById = new Map(employees.map((e, i) => [e.id, `emp_${i + 1}`]));
        payload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          company: {
            name: company.name,
            cnpj: company.cnpj,
            address: company.address,
            cityState: company.cityState,
            representativeName: company.representativeName,
            representativeRole: company.representativeRole,
            activityType: company.activityType,
            extraHourPct: company.extraHourPct,
            nightExtraPct: company.nightExtraPct,
            nightMode: company.nightMode,
            logoDataUrl: company.logoDataUrl ?? null,
          },
          shifts: shifts.map((s) => ({
            legacyKey: s.code,
            code: s.code,
            name: s.name,
            startTime: s.startTime,
            endTime: s.endTime,
            breakMinutes: s.breakMinutes,
          })),
          employees: employees.map((e, i) => ({
            legacyKey: `emp_${i + 1}`,
            name: e.name,
            cpf: e.cpf,
            role: e.role,
            admissionDate: e.admissionDate,
            salary: e.salary,
            customWeeklyHours: e.customWeeklyHours,
            defaultShiftLegacyKey: e.defaultShiftId
              ? shiftKeyById.get(e.defaultShiftId) ?? null
              : null,
            isWoman: e.isWoman,
            regime: e.regime,
          })),
          monthConfigs: [
            {
              yearMonth: monthConfig.yearMonth,
              ruleMode: monthConfig.ruleMode,
              allow8h24: monthConfig.allow8h24,
              hasCompensationAgreement: monthConfig.hasCompensationAgreement,
              allowSpreadRest: monthConfig.allowSpreadRest,
              customHolidays: monthConfig.customHolidays,
              removedHolidays: monthConfig.removedHolidays,
            },
          ],
          entries: entries.map((en) => ({
            employeeLegacyKey: empKeyById.get(en.employeeId) ?? "",
            date: en.date,
            type: en.type,
            shiftLegacyKey: en.shiftId
              ? shiftKeyById.get(en.shiftId) ?? null
              : null,
            customStart: en.customStart,
            customEnd: en.customEnd,
            customBreak: en.customBreak,
          })),
        };
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-${company.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${yearMonth}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Backup JSON exportado!");
    } catch {
      toast.error("Erro ao exportar backup JSON.");
    }
  }

  async function handleImportBackup(file: File) {
    try {
      const text = await file.text();
      const json = JSON.parse(text) as CompanyBackupJSON;
      if (!json.company?.name) {
        toast.error("Arquivo de backup inválido.");
        return;
      }
      if (onImportBackup) {
        const ws = await onImportBackup(json);
        setCompanies((prev) => [...prev, ws.company]);
        applyWorkspace(ws);
        toast.success(`Backup "${ws.company.name}" importado!`);
      } else {
        toast.info("Importação pronta — aguardando conexão com Server Action.");
      }
    } catch {
      toast.error("Não foi possível ler o arquivo JSON.");
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB]">
      {/* Conteúdo visível na tela (mantém Documentos acessível para impressão quando printMode === null) */}
      <div className={cn("flex min-h-screen", printMode !== null && "print:hidden")}>
        {/* Sidebar desktop */}
        <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:fixed lg:inset-y-0 inovare-gradient text-white z-30 shadow-xl print:hidden">
          <div className="flex flex-col h-full">
            {/* Logo Inovare */}
            <div className="px-6 pt-6 pb-5 border-b border-white/10">
              <img
                src="/images/logo-inovare-light.svg"
                alt={INOVARE_BRAND.name}
                className="h-9 w-auto"
              />
              <div className="mt-2.5 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FE7001]" />
                <span className="text-[11px] font-semibold uppercase tracking-widest text-white/75">
                  Nova Jornada · EC 141
                </span>
              </div>
            </div>

            {/* Navegação */}
            <nav className="flex-1 space-y-1.5 px-3 py-5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={cn(
                      "group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all",
                      isActive
                        ? "bg-white/15 text-white shadow-sm"
                        : "text-white/75 hover:bg-white/[0.08] hover:text-white"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-indicator"
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FE7001]"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isActive
                          ? "bg-[#E4770C] text-white"
                          : "bg-white/10 text-white/80 group-hover:bg-white/15"
                      )}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading text-sm font-bold leading-tight truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-white/60 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Rodapé institucional na sidebar */}
            <div className="border-t border-white/10 p-4 text-[11px] text-white/65 space-y-2">
              {user.role === "ADMIN" && (
                <Link
                  href="/gestao-interna-9k4m"
                  className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <ShieldCheck className="h-4 w-4 text-[#FE7001]" />
                  Painel Admin
                </Link>
              )}
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-white/90 font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#FE7001]" />
                  Suporte Inovare
                </div>
                <p className="truncate">{INOVARE_BRAND.phones}</p>
                <p className="truncate">{INOVARE_BRAND.website}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Drawer mobile */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 z-40 bg-[#092243]/60 backdrop-blur-[2px] lg:hidden"
              />
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="fixed inset-y-0 left-0 z-50 w-[270px] inovare-gradient text-white shadow-2xl lg:hidden flex flex-col"
              >
                <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
                  <img
                    src="/images/logo-inovare-light.svg"
                    alt={INOVARE_BRAND.name}
                    className="h-8 w-auto"
                  />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="flex-1 space-y-1.5 px-3 py-4">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left",
                          isActive
                            ? "bg-white/15 text-white"
                            : "text-white/75 hover:bg-white/10"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg",
                            isActive ? "bg-[#E4770C]" : "bg-white/10"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="font-heading text-sm font-bold">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                  {user.role === "ADMIN" && (
                    <Link
                      href="/gestao-interna-9k4m"
                      onClick={() => setMobileMenuOpen(false)}
                      className="mt-3 flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-left text-white hover:bg-white/20"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E4770C]">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <span className="font-heading text-sm font-bold">
                        Painel Admin
                      </span>
                    </Link>
                  )}
                </nav>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Área principal */}
        <div className="flex flex-1 flex-col lg:pl-[264px] print:pl-0 min-w-0">
          {/* Header compacto */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-white/95 px-4 sm:px-6 backdrop-blur-md print:hidden">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-border p-2 text-inovare-deep hover:bg-muted lg:hidden"
                aria-label="Abrir menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <div className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-heading text-sm sm:text-base font-extrabold text-inovare-deep truncate">
                    {company.name}
                  </p>
                  <p className="hidden sm:block text-[11px] text-muted-foreground truncate">
                    {NAV_ITEMS.find((i) => i.key === activeTab)?.label}
                  </p>
                </div>
              </div>

              <Badge
                variant={
                  activeRuleSet.weeklyLimitHours === 42
                    ? "secondary"
                    : activeRuleSet.weeklyLimitHours === 40
                      ? "default"
                      : "navySoft"
                }
                className="hidden md:inline-flex tabular-nums"
              >
                Regra {activePeriodHoursBadge}
              </Badge>

              {isLoadingWorkspace && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span className="hidden sm:inline">Carregando...</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {user.role === "ADMIN" && (
                <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
                  <Link href="/gestao-interna-9k4m">
                    <ShieldCheck className="h-4 w-4 text-[#E4770C]" />
                    <span>Painel Admin</span>
                  </Link>
                </Button>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (activeTab === "DOCUMENTS") {
                    window.print();
                  } else if (
                    activeTab === "SCHEDULE" &&
                    scheduleSubTab === "EMPLOYEE"
                  ) {
                    triggerPrint("ONE_EMPLOYEE");
                  } else {
                    triggerPrint("MAP");
                  }
                }}
              >
                <Printer className="h-4 w-4" />
                <span className="hidden sm:inline">Imprimir</span>
              </Button>

              <div className="hidden md:flex items-center gap-2 border-l border-border pl-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <span className="max-w-[140px] truncate text-xs font-semibold text-inovare-deep">
                  {user.name}
                </span>
              </div>

              <Button
                asChild
                size="sm"
                variant="ghost"
                className="text-muted-foreground hover:text-primary"
                title="Alterar senha"
              >
                <Link href="/trocar-senha" aria-label="Alterar senha">
                  <KeyRound className="h-4 w-4" />
                </Link>
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="text-muted-foreground hover:text-destructive"
                title="Sair da conta"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sair</span>
              </Button>
            </div>
          </header>

          {/* Conteúdo dinâmico das abas */}
          <main className="flex-1 p-4 sm:p-6 print:p-0 max-w-[1600px] w-full mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                {activeTab === "SCHEDULE" && (
                  <>
                    <CompanyBar
                      companies={companies}
                      activeCompany={company}
                      onSelectCompany={handleSelectCompany}
                      onNewCompany={() => {
                        setCompanyModalMode("create");
                        setCompanyModalOpen(true);
                      }}
                      onEditCompany={() => {
                        setCompanyModalMode("edit");
                        setCompanyModalOpen(true);
                      }}
                      onDeleteCompany={handleDeleteCompany}
                      onExportBackup={handleExportBackup}
                      onImportBackup={handleImportBackup}
                      onClearMonth={handleClearMonth}
                      canDeleteCompany={companies.length > 1}
                    />

                    {/* Sub-tabs da Escala */}
                    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-white p-1 shadow-sm">
                      {SCHEDULE_SUBTABS.map((sub) => {
                        const Icon = sub.icon;
                        const active = scheduleSubTab === sub.key;
                        return (
                          <button
                            key={sub.key}
                            type="button"
                            onClick={() => setScheduleSubTab(sub.key)}
                            className={cn(
                              "relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all",
                              active
                                ? "bg-primary text-white shadow-sm"
                                : "text-inovare-slate hover:bg-muted hover:text-inovare-deep"
                            )}
                          >
                            <Icon className="h-4 w-4" />
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={scheduleSubTab}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-4"
                      >
                        {scheduleSubTab === "SETUP" && (
                          <>
                            <ShiftsManager
                              shifts={shifts}
                              onSaveShift={handleSaveShift}
                              onDeleteShift={handleDeleteShift}
                            />
                            <EmployeesManager
                              employees={employees}
                              shifts={shifts}
                              onSaveEmployee={handleSaveEmployee}
                              onDeleteEmployee={handleDeleteEmployee}
                            />
                          </>
                        )}

                        {scheduleSubTab === "GRID" && (
                          <>
                            <MonthConfigAndGenerator
                              yearMonth={yearMonth}
                              onChangeYearMonth={handleChangeYearMonth}
                              monthConfig={monthConfig}
                              onUpdateMonthConfig={handleUpdateMonthConfig}
                              activityType={company.activityType}
                              onChangeActivityType={handleChangeActivityType}
                              onGenerateProposal={handleGenerateProposal}
                              onCopyPrevMonth={handleCopyPrevMonth}
                              activeRuleLabel={activeRuleSet.label}
                            />
                            <MonthGrid
                              company={company}
                              yearMonth={yearMonth}
                              monthConfig={monthConfig}
                              shifts={shifts}
                              employees={employees}
                              entries={entries}
                              prevEntries={prevEntries}
                              onPaintCell={handlePaintCell}
                              onToggleHoliday={handleToggleHoliday}
                              onPrintMap={() => triggerPrint("MAP")}
                              onPrintAllEmployees={() =>
                                triggerPrint("ALL_EMPLOYEES")
                              }
                              onSelectEmployeeDetail={(empId) => {
                                setSelectedEmployeeId(empId);
                                setScheduleSubTab("EMPLOYEE");
                              }}
                            />
                          </>
                        )}

                        {scheduleSubTab === "EMPLOYEE" && (
                          <EmployeeDetailView
                            company={company}
                            yearMonth={yearMonth}
                            monthConfig={monthConfig}
                            shifts={shifts}
                            employees={employees}
                            selectedEmployeeId={selectedEmployeeId}
                            onSelectEmployee={setSelectedEmployeeId}
                            entries={entries}
                            prevEntries={prevEntries}
                            onSaveEntry={handleSaveEntry}
                            onDeleteEntry={handleDeleteEntry}
                            onApplyPattern={handleApplyEmployeePattern}
                            onPrintOneEmployee={(empId) => {
                              setSelectedEmployeeId(empId);
                              triggerPrint("ONE_EMPLOYEE");
                            }}
                          />
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </>
                )}

                {activeTab === "SIMULATOR" && (
                  <SimulatorTab company={company} />
                )}

                {activeTab === "CALCULATOR" && (
                  <CalculatorTab
                    company={company}
                    onSaveCalcSettings={handleSaveCalcSettings}
                  />
                )}

                {activeTab === "CHANGES" && <ChangesTab />}

                {activeTab === "DOCUMENTS" && (
                  <DocumentsTab
                    company={company}
                    shifts={shifts}
                    employees={employees}
                    monthConfig={monthConfig}
                    yearMonth={yearMonth}
                    onUpdateCompanyLogo={async (logoDataUrl) => {
                      if (onSaveCompany) {
                        const updated = await onSaveCompany(company.id, {
                          logoDataUrl,
                        });
                        setCompany(updated);
                        setCompanies((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                      } else {
                        const updated = { ...company, logoDataUrl };
                        setCompany(updated);
                        setCompanies((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                      }
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Modal de criar/editar empresa */}
      <CompanyModal
        open={companyModalOpen}
        onOpenChange={setCompanyModalOpen}
        mode={companyModalMode}
        initialCompany={companyModalMode === "edit" ? company : null}
        onSubmit={handleCompanyModalSubmit}
      />

      {/* Camada de impressão A4 */}
      <PrintViews
        mode={printMode}
        company={company}
        yearMonth={yearMonth}
        monthConfig={monthConfig}
        shifts={shifts}
        employees={employees}
        entries={entries}
        prevEntries={prevEntries}
        selectedEmployeeId={selectedEmployeeId}
      />
    </div>
  );
}
