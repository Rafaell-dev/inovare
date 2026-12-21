"use client";

import {
  calculateEmployeeMonthSummary,
  calculateShiftMetrics,
  formatMinutes,
  getHolidaysForMonth,
} from "@/core/labor-rules";
import {
  formatDayMonthBR,
  formatYearMonthLabel,
  getMonthDays,
  getUTCDayOfWeek,
  getWeekdayShort,
} from "@/lib/utils";
import {
  INOVARE_BRAND,
  type CompanyDTO,
  type EmployeeDTO,
  type MonthConfigDTO,
  type ScheduleEntryDTO,
  type ShiftDTO,
} from "@/types/domain";

export type PrintMode = "MAP" | "ALL_EMPLOYEES" | "ONE_EMPLOYEE" | null;

interface PrintViewsProps {
  mode: PrintMode;
  company: CompanyDTO;
  yearMonth: string;
  monthConfig: MonthConfigDTO;
  shifts: ShiftDTO[];
  employees: EmployeeDTO[];
  entries: ScheduleEntryDTO[];
  prevEntries: ScheduleEntryDTO[];
  selectedEmployeeId: string | null;
}

function PrintHeader({
  company,
  title,
  subtitle,
}: {
  company: CompanyDTO;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mb-3 flex items-center justify-between border-b-2 border-[#0D3B77] pb-2.5">
      <div className="flex items-center gap-3">
        <img
          src={company.logoDataUrl || "/images/logo-inovare-dark.svg"}
          alt={company.logoDataUrl ? company.name : INOVARE_BRAND.name}
          className="h-8 max-w-[160px] w-auto object-contain"
        />
        <div className="border-l border-slate-300 pl-3">
          <h1 className="font-heading text-sm font-extrabold text-[#092243] leading-tight">
            {title}
          </h1>
          <p className="text-[10px] text-slate-600">{subtitle}</p>
        </div>
      </div>

      <div className="text-right text-[10px] text-slate-700 leading-snug">
        <p className="font-bold text-[#0D3B77]">{company.name}</p>
        <p>
          {company.cnpj ? `CNPJ ${company.cnpj}` : "CNPJ não informado"}
          {company.cityState ? ` · ${company.cityState}` : ""}
        </p>
        <p className="text-slate-600">{INOVARE_BRAND.shortName}</p>
      </div>
    </header>
  );
}

function SingleEmployeePrintSheet({
  employee,
  company,
  yearMonth,
  monthConfig,
  shifts,
  entries,
  prevEntries,
  pageBreak,
}: {
  employee: EmployeeDTO;
  company: CompanyDTO;
  yearMonth: string;
  monthConfig: MonthConfigDTO;
  shifts: ShiftDTO[];
  entries: ScheduleEntryDTO[];
  prevEntries: ScheduleEntryDTO[];
  pageBreak: boolean;
}) {
  const days = getMonthDays(yearMonth);
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const holidays = getHolidaysForMonth(
    yearMonth,
    monthConfig.customHolidays,
    monthConfig.removedHolidays
  );
  const holidayMap = new Map(holidays.map((h) => [h.date, h]));
  const empEntries = entries.filter((e) => e.employeeId === employee.id);
  const empPrev = prevEntries.filter((e) => e.employeeId === employee.id);
  const entryMap = new Map(empEntries.map((e) => [e.date, e]));

  const summary = calculateEmployeeMonthSummary(
    employee,
    empEntries,
    empPrev,
    shifts,
    monthConfig,
    company
  );

  return (
    <section
      className={`print-portrait px-1.5 ${pageBreak ? "page-break-after" : ""}`}
    >
      <PrintHeader
        company={company}
        title="Escala Individual de Trabalho"
        subtitle={`Competência: ${formatYearMonthLabel(yearMonth)}`}
      />

      {/* Dados do colaborador */}
      <div className="mb-3 grid grid-cols-4 gap-2 rounded border border-slate-300 bg-slate-50 p-2 text-[9px]">
        <div className="col-span-2">
          <span className="font-bold uppercase text-slate-500 block">
            Colaborador
          </span>
          <span className="font-bold text-[#092243] text-[10px]">
            {employee.name}
          </span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">Cargo</span>
          <span>{employee.role || "—"}</span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">CPF</span>
          <span className="tabular-nums">{employee.cpf || "—"}</span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">
            Total horas
          </span>
          <span className="font-bold tabular-nums text-[#0D3B77]">
            {formatMinutes(summary.totalWorkedMinutes)}
          </span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">
            Folgas / Feriados
          </span>
          <span className="font-bold tabular-nums">
            {summary.totalOffDays} / {summary.totalHolidayOffDays}
          </span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">
            Horas a mais
          </span>
          <span className="font-bold tabular-nums">
            {formatMinutes(summary.totalOvertimeMinutes)}
          </span>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-500 block">
            Horas noturnas
          </span>
          <span className="font-bold tabular-nums">
            {formatMinutes(summary.totalNightMinutes)}
          </span>
        </div>
      </div>

      {/* Tabela dia a dia */}
      <table className="w-full border-collapse border border-slate-300 text-[8.5px]">
        <thead>
          <tr className="bg-[#0D3B77] text-white">
            <th className="border border-slate-300 px-1.5 py-1 text-left">
              Data
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-center">
              Dia
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-left">
              Situação / Turno
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-center">
              Entrada
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-center">
              Saída
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-center">
              Intervalo
            </th>
            <th className="border border-slate-300 px-1.5 py-1 text-center">
              Carga
            </th>
          </tr>
        </thead>
        <tbody>
          {days.map((date) => {
            const entry = entryMap.get(date);
            const dow = getUTCDayOfWeek(date);
            const isSun = dow === 0;
            const holiday = holidayMap.get(date);
            const shift =
              entry?.shiftId ? shiftMap.get(entry.shiftId) : undefined;
            const start = entry?.customStart ?? shift?.startTime ?? "";
            const end = entry?.customEnd ?? shift?.endTime ?? "";
            const brk = entry?.customBreak ?? shift?.breakMinutes ?? 0;
            const metrics =
              entry?.type === "WORK" && start && end
                ? calculateShiftMetrics(start, end, brk, company.nightMode)
                : null;

            const situation = !entry
              ? "—"
              : entry.type === "WORK"
                ? `${shift?.code ?? "T"} — ${shift?.name ?? "Trabalho"}`
                : entry.type === "OFF"
                  ? "Folga semanal (F)"
                  : entry.type === "HOLIDAY_OFF"
                    ? `Folga de feriado (FR)${holiday ? ` · ${holiday.name}` : ""}`
                    : entry.type === "VACATION"
                      ? "Férias (FÉ)"
                      : "Afastamento (AF)";

            return (
              <tr
                key={date}
                className={
                  holiday
                    ? "bg-amber-50"
                    : isSun
                      ? "bg-slate-100"
                      : "bg-white"
                }
              >
                <td className="border border-slate-300 px-1.5 py-0.5 tabular-nums font-medium">
                  {formatDayMonthBR(date)}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-center uppercase">
                  {getWeekdayShort(date)}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5">
                  {situation}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-center tabular-nums">
                  {entry?.type === "WORK" ? start : "—"}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-center tabular-nums">
                  {entry?.type === "WORK" ? end : "—"}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-center tabular-nums">
                  {entry?.type === "WORK" ? `${brk}m` : "—"}
                </td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-center tabular-nums font-semibold">
                  {metrics ? formatMinutes(metrics.workedMinutes) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Bloco de ciência e assinatura */}
      <div className="mt-5 avoid-break text-[9px] text-slate-700 space-y-4">
        <p>
          Declaro ter recebido e tomado ciência da minha escala mensal de
          trabalho referente a{" "}
          <strong>{formatYearMonthLabel(yearMonth)}</strong>.
        </p>

        <div className="grid grid-cols-3 gap-6 pt-5 text-center">
          <div>
            <div className="border-t border-slate-600 pt-1">
              <p className="font-bold text-[#092243]">{employee.name}</p>
              <p className="text-[8px] text-slate-500">
                Assinatura do(a) colaborador(a)
              </p>
            </div>
          </div>
          <div>
            <div className="border-t border-slate-600 pt-1">
              <p className="font-bold text-[#092243]">
                {company.representativeName || company.name}
              </p>
              <p className="text-[8px] text-slate-500">
                {company.representativeRole || "Representante legal / Empresa"}
              </p>
            </div>
          </div>
          <div>
            <div className="border-t border-slate-600 pt-1">
              <p className="font-bold text-[#092243]">___ / ___ / ______</p>
              <p className="text-[8px] text-slate-500">Data de recebimento</p>
            </div>
          </div>
        </div>
      </div>

      <footer className="mt-4 flex justify-between border-t border-slate-200 pt-1.5 text-[7.5px] text-slate-600">
        <span>
          {INOVARE_BRAND.name} · {INOVARE_BRAND.phones}
        </span>
        <span>
          {INOVARE_BRAND.website} · CNPJ {INOVARE_BRAND.cnpj}
        </span>
      </footer>
    </section>
  );
}

export function PrintViews({
  mode,
  company,
  yearMonth,
  monthConfig,
  shifts,
  employees,
  entries,
  prevEntries,
  selectedEmployeeId,
}: PrintViewsProps) {
  if (!mode) return null;

  const days = getMonthDays(yearMonth);
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const holidays = getHolidaysForMonth(
    yearMonth,
    monthConfig.customHolidays,
    monthConfig.removedHolidays
  );
  const holidayMap = new Map(holidays.map((h) => [h.date, h]));
  const entryMap = new Map(entries.map((e) => [`${e.employeeId}::${e.date}`, e]));

  if (mode === "MAP") {
    return (
      <div className="print-only print-landscape px-1.5 py-1">
        <PrintHeader
          company={company}
          title="Mapa Mensal de Escala da Equipe"
          subtitle={`Competência: ${formatYearMonthLabel(yearMonth)}`}
        />

        <table className="w-full border-collapse border border-slate-400 text-[7px]">
          <thead>
            <tr className="bg-[#0D3B77] text-white">
              <th className="border border-slate-400 px-1.5 py-1 text-left min-w-[110px]">
                Colaborador
              </th>
              {days.map((date) => {
                const isHoliday = holidayMap.has(date);
                const isSun = getUTCDayOfWeek(date) === 0;
                return (
                  <th
                    key={date}
                    className={`border border-slate-400 px-0.5 py-1 text-center ${
                      isHoliday
                        ? "bg-[#B85A00]"
                        : isSun
                          ? "bg-[#092243]"
                          : "bg-[#0D3B77]"
                    }`}
                  >
                    <div className="font-bold tabular-nums">
                      {date.slice(8, 10)}
                    </div>
                    <div className="text-[6px] uppercase opacity-80">
                      {getWeekdayShort(date).slice(0, 1)}
                    </div>
                  </th>
                );
              })}
              <th className="border border-slate-400 px-1 py-1 text-center">
                Horas
              </th>
              <th className="border border-slate-400 px-1 py-1 text-center">
                Folgas
              </th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => {
              const empEntries = entries.filter((e) => e.employeeId === emp.id);
              const empPrev = prevEntries.filter((e) => e.employeeId === emp.id);
              const summary = calculateEmployeeMonthSummary(
                emp,
                empEntries,
                empPrev,
                shifts,
                monthConfig,
                company
              );
              return (
                <tr key={emp.id}>
                  <td className="border border-slate-300 px-1.5 py-1 font-semibold text-[#092243]">
                    {emp.name}
                  </td>
                  {days.map((date) => {
                    const entry = entryMap.get(`${emp.id}::${date}`);
                    const text = !entry
                      ? ""
                      : entry.type === "WORK"
                        ? shiftMap.get(entry.shiftId ?? "")?.code ?? "T"
                        : entry.type === "OFF"
                          ? "F"
                          : entry.type === "HOLIDAY_OFF"
                            ? "FR"
                            : entry.type === "VACATION"
                              ? "FÉ"
                              : "AF";
                    const bg =
                      entry?.type === "OFF"
                        ? "bg-emerald-50 text-emerald-800"
                        : entry?.type === "HOLIDAY_OFF"
                          ? "bg-amber-50 text-amber-800"
                          : entry?.type === "VACATION"
                            ? "bg-sky-50 text-sky-800"
                            : entry?.type === "LEAVE"
                              ? "bg-violet-50 text-violet-800"
                              : entry?.type === "WORK"
                                ? "bg-blue-50 text-[#0D3B77]"
                                : "";
                    return (
                      <td
                        key={date}
                        className={`border border-slate-300 px-0.5 py-1 text-center font-bold ${bg}`}
                      >
                        {text}
                      </td>
                    );
                  })}
                  <td className="border border-slate-300 px-1 py-1 text-center font-semibold tabular-nums">
                    {formatMinutes(summary.totalWorkedMinutes)}
                  </td>
                  <td className="border border-slate-300 px-1 py-1 text-center font-semibold tabular-nums">
                    {summary.totalOffDays + summary.totalHolidayOffDays}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Legenda de turnos */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[8px] text-slate-700">
          <span className="font-bold text-[#0D3B77]">Legenda:</span>
          {shifts.map((s) => (
            <span key={s.id}>
              <strong>{s.code}</strong> = {s.name} ({s.startTime}–{s.endTime},{" "}
              {s.breakMinutes}m int.)
            </span>
          ))}
          <span>
            <strong>F</strong> = Folga semanal
          </span>
          <span>
            <strong>FR</strong> = Feriado
          </span>
          <span>
            <strong>FÉ</strong> = Férias
          </span>
          <span>
            <strong>AF</strong> = Afastamento
          </span>
        </div>

        <footer className="mt-4 flex justify-between border-t border-slate-200 pt-1.5 text-[7.5px] text-slate-600">
          <span>
            {INOVARE_BRAND.name} · {INOVARE_BRAND.email} · {INOVARE_BRAND.phones}
          </span>
          <span>{INOVARE_BRAND.website}</span>
        </footer>
      </div>
    );
  }

  if (mode === "ONE_EMPLOYEE") {
    const emp =
      employees.find((e) => e.id === selectedEmployeeId) ?? employees[0];
    if (!emp) return null;
    return (
      <div className="print-only">
        <SingleEmployeePrintSheet
          employee={emp}
          company={company}
          yearMonth={yearMonth}
          monthConfig={monthConfig}
          shifts={shifts}
          entries={entries}
          prevEntries={prevEntries}
          pageBreak={false}
        />
      </div>
    );
  }

  return (
    <div className="print-only">
      {employees.map((emp, idx) => (
        <SingleEmployeePrintSheet
          key={emp.id}
          employee={emp}
          company={company}
          yearMonth={yearMonth}
          monthConfig={monthConfig}
          shifts={shifts}
          entries={entries}
          prevEntries={prevEntries}
          pageBreak={idx < employees.length - 1}
        />
      ))}
    </div>
  );
}
