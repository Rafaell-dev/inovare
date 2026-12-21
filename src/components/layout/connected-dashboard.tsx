"use client";

import { useCallback, useRef } from "react";
import {
  DashboardShell,
  type DashboardShellProps,
} from "@/components/layout/dashboard-shell";
import { getCompanyWorkspace } from "@/actions/workspace";
import {
  createCompany,
  deleteCompany,
  exportCompanyBackup,
  importCompanyBackup,
  updateCompany,
  updateCompanyCalcSettings,
} from "@/actions/company";
import { deleteShift, upsertShift } from "@/actions/shift";
import { deleteEmployee, upsertEmployee } from "@/actions/employee";
import {
  bulkUpsertScheduleEntries,
  clearMonthSchedule,
  copyPreviousMonthSchedule,
  deleteScheduleEntry,
  upsertMonthConfig,
  upsertScheduleEntry,
} from "@/actions/schedule";
import type {
  CompanyBackupJSON,
  CompanyDTO,
  CompanyWorkspaceDTO,
  EmployeeDTO,
  MonthConfigDTO,
  NightMode,
  ScheduleEntryDTO,
  ShiftDTO,
} from "@/types/domain";
import type { CompanyFormValues } from "@/components/schedule/company-modal";
import type { ShiftFormValues } from "@/components/schedule/shifts-manager";
import type { EmployeeFormValues } from "@/components/schedule/employees-manager";

interface ConnectedDashboardProps {
  user: DashboardShellProps["user"];
  initialCompanies: CompanyDTO[];
  initialWorkspace: CompanyWorkspaceDTO;
}

export function ConnectedDashboard({
  user,
  initialCompanies,
  initialWorkspace,
}: ConnectedDashboardProps) {
  const activeYearMonthRef = useRef<string>(
    initialWorkspace.monthConfig.yearMonth
  );

  const handleLoadWorkspace = useCallback(
    async (companyId: string, yearMonth: string) => {
      activeYearMonthRef.current = yearMonth;
      return getCompanyWorkspace(companyId, yearMonth);
    },
    []
  );

  const handleCreateCompany = useCallback(
    async (values: CompanyFormValues): Promise<CompanyWorkspaceDTO> => {
      const created = await createCompany(values);
      return getCompanyWorkspace(created.id, activeYearMonthRef.current);
    },
    []
  );

  const handleSaveCompany = useCallback(
    async (
      companyId: string,
      values: Partial<CompanyDTO>
    ): Promise<CompanyDTO> => {
      return updateCompany(companyId, {
        ...(values.name !== undefined ? { name: values.name } : {}),
        ...(values.cnpj !== undefined ? { cnpj: values.cnpj } : {}),
        ...(values.address !== undefined ? { address: values.address } : {}),
        ...(values.cityState !== undefined
          ? { cityState: values.cityState }
          : {}),
        ...(values.representativeName !== undefined
          ? { representativeName: values.representativeName }
          : {}),
        ...(values.representativeRole !== undefined
          ? { representativeRole: values.representativeRole }
          : {}),
        ...(values.activityType !== undefined
          ? { activityType: values.activityType }
          : {}),
        ...(values.logoDataUrl !== undefined
          ? { logoDataUrl: values.logoDataUrl }
          : {}),
      });
    },
    []
  );

  const handleDeleteCompany = useCallback(async (companyId: string) => {
    await deleteCompany(companyId);
  }, []);

  const handleSaveShift = useCallback(
    async (companyId: string, values: ShiftFormValues): Promise<ShiftDTO> => {
      return upsertShift({
        id: values.id,
        companyId,
        code: values.code,
        name: values.name,
        startTime: values.startTime,
        endTime: values.endTime,
        breakMinutes: values.breakMinutes,
      });
    },
    []
  );

  const handleDeleteShift = useCallback(async (shiftId: string) => {
    await deleteShift(shiftId);
  }, []);

  const handleSaveEmployee = useCallback(
    async (
      companyId: string,
      values: EmployeeFormValues
    ): Promise<EmployeeDTO> => {
      return upsertEmployee({
        id: values.id,
        companyId,
        name: values.name,
        cpf: values.cpf,
        role: values.role,
        admissionDate: values.admissionDate,
        salary: values.salary,
        customWeeklyHours: values.customWeeklyHours,
        defaultShiftId: values.defaultShiftId,
        isWoman: values.isWoman,
        regime: values.regime,
      });
    },
    []
  );

  const handleDeleteEmployee = useCallback(async (employeeId: string) => {
    await deleteEmployee(employeeId);
  }, []);

  const handleSaveMonthConfig = useCallback(
    async (config: MonthConfigDTO): Promise<MonthConfigDTO> => {
      activeYearMonthRef.current = config.yearMonth;
      return upsertMonthConfig({
        companyId: config.companyId,
        yearMonth: config.yearMonth,
        ruleMode: config.ruleMode,
        allow8h24: config.allow8h24,
        hasCompensationAgreement: config.hasCompensationAgreement,
        allowSpreadRest: config.allowSpreadRest,
        customHolidays: config.customHolidays,
        removedHolidays: config.removedHolidays,
      });
    },
    []
  );

  const handleSaveEntry = useCallback(
    async (entry: ScheduleEntryDTO): Promise<ScheduleEntryDTO> => {
      return upsertScheduleEntry({
        employeeId: entry.employeeId,
        date: entry.date,
        type: entry.type,
        shiftId: entry.shiftId,
        customStart: entry.customStart,
        customEnd: entry.customEnd,
        customBreak: entry.customBreak,
      });
    },
    []
  );

  const handleBulkSaveEntries = useCallback(
    async (
      companyId: string,
      yearMonth: string,
      entries: ScheduleEntryDTO[],
      replaceAll?: boolean
    ): Promise<ScheduleEntryDTO[]> => {
      if (replaceAll) {
        await clearMonthSchedule(companyId, yearMonth);
      }
      if (entries.length === 0) return [];
      return bulkUpsertScheduleEntries(
        companyId,
        entries.map((entry) => ({
          employeeId: entry.employeeId,
          date: entry.date,
          type: entry.type,
          shiftId: entry.shiftId,
          customStart: entry.customStart,
          customEnd: entry.customEnd,
          customBreak: entry.customBreak,
        }))
      );
    },
    []
  );

  const handleDeleteEntry = useCallback(
    async (employeeId: string, date: string) => {
      await deleteScheduleEntry(employeeId, date);
    },
    []
  );

  const handleClearMonth = useCallback(
    async (companyId: string, yearMonth: string) => {
      await clearMonthSchedule(companyId, yearMonth);
    },
    []
  );

  const handleCopyPrevMonth = useCallback(
    async (
      companyId: string,
      yearMonth: string
    ): Promise<ScheduleEntryDTO[]> => {
      return copyPreviousMonthSchedule(companyId, yearMonth);
    },
    []
  );

  const handleSaveCalcSettings = useCallback(
    async (
      companyId: string,
      settings: {
        extraHourPct: number;
        nightExtraPct: number;
        nightMode: NightMode;
      }
    ): Promise<CompanyDTO> => {
      return updateCompanyCalcSettings({
        companyId,
        ...settings,
      });
    },
    []
  );

  const handleExportBackup = useCallback(async (companyId: string) => {
    return exportCompanyBackup(companyId);
  }, []);

  const handleImportBackup = useCallback(
    async (backup: CompanyBackupJSON): Promise<CompanyWorkspaceDTO> => {
      const imported = await importCompanyBackup(backup);
      return getCompanyWorkspace(imported.id, activeYearMonthRef.current);
    },
    []
  );

  return (
    <DashboardShell
      user={user}
      initialCompanies={initialCompanies}
      initialWorkspace={initialWorkspace}
      onLoadWorkspace={handleLoadWorkspace}
      onCreateCompany={handleCreateCompany}
      onSaveCompany={handleSaveCompany}
      onDeleteCompany={handleDeleteCompany}
      onSaveShift={handleSaveShift}
      onDeleteShift={handleDeleteShift}
      onSaveEmployee={handleSaveEmployee}
      onDeleteEmployee={handleDeleteEmployee}
      onSaveMonthConfig={handleSaveMonthConfig}
      onSaveEntry={handleSaveEntry}
      onBulkSaveEntries={handleBulkSaveEntries}
      onDeleteEntry={handleDeleteEntry}
      onClearMonth={handleClearMonth}
      onCopyPrevMonth={handleCopyPrevMonth}
      onSaveCalcSettings={handleSaveCalcSettings}
      onExportBackup={handleExportBackup}
      onImportBackup={handleImportBackup}
    />
  );
}
