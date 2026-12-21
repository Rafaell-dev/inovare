"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  FileSignature,
  Megaphone,
  ClipboardCheck,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  RotateCcw,
  Lightbulb,
  Loader2,
  User,
  Calendar,
  Scale,
  CheckCircle2,
  ImagePlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { processLogoFile } from "@/lib/logo-upload";
import {
  INOVARE_BRAND,
  type DocumentGeneratePayload,
  type DocumentScheduleRow,
  type DocumentTemplateType,
  type DocumentsTabProps,
  type EmployeeDTO,
  type ShiftDTO,
} from "@/types/domain";
import { buildDefaultScheduleRows } from "@/core/documents/extenso";
import {
  TEMPLATE_META,
  TEMPLATE_ORDER,
  buildRenderedDocument,
  getTemplateGuidance,
  type DocBlock,
  type TextRun,
} from "@/core/documents/templates";

const TEMPLATE_ICONS: Record<DocumentTemplateType, React.ComponentType<{ className?: string }>> = {
  ADITIVO: FileSignature,
  COMPENSACAO: Scale,
  COMUNICADO: Megaphone,
  TERMO_CIENCIA: ClipboardCheck,
};

function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function getDefaultWeeklyHours(
  employee: EmployeeDTO | null,
  ruleMode: DocumentsTabProps["monthConfig"]["ruleMode"]
): number {
  if (employee?.customWeeklyHours && employee.customWeeklyHours > 0) {
    return employee.customWeeklyHours;
  }
  if (ruleMode === "FINAL_40") return 40;
  if (ruleMode === "PRE_2026") return 44;
  return 42;
}

function getDivisorForWeekly(weeklyHours: number): number {
  if (weeklyHours <= 40) return 200;
  if (weeklyHours <= 42) return 210;
  return 220;
}

function findShift(shifts: ShiftDTO[], shiftId: string | null | undefined): ShiftDTO | null {
  if (!shiftId) return null;
  return shifts.find((s) => s.id === shiftId) ?? null;
}

function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
  description,
  badge,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  badge?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
        checked
          ? "border-[#0D3B77]/35 bg-[#0D3B77]/[0.04]"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-800">{label}</span>
          {badge && (
            <span className="rounded bg-[#E4770C]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#b85d05]">
              {badge}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={(e) => {
          e.preventDefault();
          onChange(!checked);
        }}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D3B77]/30 ${
          checked ? "bg-[#0D3B77]" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

function renderRuns(runs: TextRun[]): React.ReactNode {
  return runs.map((run, idx) => {
    let content: React.ReactNode = run.text;
    if (run.bold && run.italic) {
      content = (
        <strong className="font-bold italic text-slate-900">{run.text}</strong>
      );
    } else if (run.bold) {
      content = <strong className="font-semibold text-slate-900">{run.text}</strong>;
    } else if (run.italic) {
      content = <em className="italic">{run.text}</em>;
    }
    return <React.Fragment key={idx}>{content}</React.Fragment>;
  });
}

function renderPreviewBlock(block: DocBlock, idx: number): React.ReactNode {
  switch (block.type) {
    case "heading":
      return (
        <h3
          key={idx}
          className={`font-bold text-[#0D3B77] ${
            block.level === 2
              ? "mt-5 mb-2 border-b border-slate-300 pb-1 text-[11.5px] tracking-wide"
              : "mt-4 mb-2 text-[13px]"
          }`}
        >
          {block.text}
        </h3>
      );

    case "paragraph": {
      const alignClass =
        block.align === "center"
          ? "text-center"
          : block.align === "right"
            ? "text-right"
            : block.align === "justify"
              ? "text-justify"
              : "text-left";
      const spacingClass =
        block.spacingAfter === "sm"
          ? "mb-2"
          : block.spacingAfter === "lg"
            ? "mb-5"
            : "mb-3";
      return (
        <p
          key={idx}
          className={`${alignClass} ${spacingClass} text-[11.5px] leading-[1.6] text-slate-800`}
        >
          {renderRuns(block.runs)}
        </p>
      );
    }

    case "bullets":
      return (
        <ul key={idx} className="mb-3.5 space-y-1.5 pl-5 text-[11.5px] leading-[1.55] text-slate-800">
          {block.items.map((itemRuns, bIdx) => (
            <li key={bIdx} className="list-disc text-justify marker:text-[#E4770C]">
              {renderRuns(itemRuns)}
            </li>
          ))}
        </ul>
      );

    case "table":
      return (
        <div key={idx} className="my-3 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[480px] print:min-w-0 border-collapse text-[10.5px]">
            <thead>
              <tr className="bg-[#0D3B77] text-white">
                {block.headers.map((header, hIdx) => {
                  const align =
                    block.align?.[hIdx] === "center"
                      ? "text-center"
                      : block.align?.[hIdx] === "right"
                        ? "text-right"
                        : "text-left";
                  return (
                    <th
                      key={hIdx}
                      style={
                        block.colWidthsPct?.[hIdx]
                          ? { width: `${block.colWidthsPct[hIdx]}%` }
                          : undefined
                      }
                      className={`border border-[#0D3B77] border-b-2 border-b-[#E4770C] px-2.5 py-2 font-semibold ${align}`}
                    >
                      {header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={rIdx % 2 === 1 ? "bg-slate-50" : "bg-white"}
                >
                  {row.map((cell, cIdx) => {
                    const align =
                      block.align?.[cIdx] === "center"
                        ? "text-center"
                        : block.align?.[cIdx] === "right"
                          ? "text-right"
                          : "text-left";
                    return (
                      <td
                        key={cIdx}
                        className={`border border-slate-300 px-2.5 py-1.5 text-slate-800 ${align}`}
                      >
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "signatures": {
      const isSingle = block.items.length === 1;
      return (
        <div
          key={idx}
          className={`mt-10 grid gap-x-10 gap-y-10 ${
            isSingle ? "mx-auto max-w-xs grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
          }`}
        >
          {block.items.map((sig, sIdx) => (
            <div key={sIdx} className="pt-4 text-center break-inside-avoid">
              <div className="border-t border-[#0D3B77] pt-1.5">
                <p className="text-[10.5px] font-bold tracking-wide text-[#0D3B77]">
                  {sig.label}
                </p>
                {sig.name && (
                  <p className="mt-0.5 text-[10.5px] font-semibold text-slate-800">
                    {sig.name}
                  </p>
                )}
                {sig.detail && (
                  <p className="mt-0.5 text-[9.5px] text-slate-500">
                    {sig.detail}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }
  }
}

export function DocumentsTab({
  company,
  shifts,
  employees,
  monthConfig,
  yearMonth,
  onUpdateCompanyLogo,
}: DocumentsTabProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [useCustomLogo, setUseCustomLogo] = useState<boolean>(
    Boolean(company.logoDataUrl)
  );
  const [uploadingLogo, setUploadingLogo] = useState<boolean>(false);
  const initialEmployee = employees[0] ?? null;
  const initialShift = findShift(shifts, initialEmployee?.defaultShiftId);
  const initialWeekly = getDefaultWeeklyHours(initialEmployee, monthConfig.ruleMode);
  const initial12x36 = initialEmployee?.regime === "ESCALA_12X36";
  const today = getTodayISO();

  const [template, setTemplate] = useState<DocumentTemplateType>("ADITIVO");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    initialEmployee?.id ?? ""
  );
  const [cityState, setCityState] = useState<string>(
    company.cityState || "Garanhuns/PE"
  );
  const [issueDate, setIssueDate] = useState<string>(today);
  const [effectiveDate, setEffectiveDate] = useState<string>("2026-12-16");
  const [referenceMonth, setReferenceMonth] = useState<string>(yearMonth);

  // Cláusulas condicionais
  const [optRevezamento, setOptRevezamento] = useState<boolean>(false);
  const [optMulher, setOptMulher] = useState<boolean>(
    initialEmployee?.isWoman ?? false
  );
  const [opt8h24, setOpt8h24] = useState<boolean>(monthConfig.allow8h24);
  const [opt8h24Basis, setOpt8h24Basis] = useState<"STF" | "COLETIVA">("STF");
  const [collectiveAgreementNumber, setCollectiveAgreementNumber] =
    useState<string>("");
  const [collectiveAgreementDate, setCollectiveAgreementDate] =
    useState<string>("");
  const [opt12x36, setOpt12x36] = useState<boolean>(initial12x36);

  // Tabela e parâmetros do Aditivo
  const [weeklyHours, setWeeklyHours] = useState<number>(initialWeekly);
  const [divisor, setDivisor] = useState<number>(
    getDivisorForWeekly(initialWeekly)
  );
  const [scheduleRows, setScheduleRows] = useState<DocumentScheduleRow[]>(() =>
    buildDefaultScheduleRows(
      initialShift,
      initialWeekly,
      monthConfig.allow8h24,
      initial12x36
    )
  );

  // Campos de Compensação
  const [compensationNoticeHours, setCompensationNoticeHours] =
    useState<number>(48);
  const [compensationNoticeMethod, setCompensationNoticeMethod] =
    useState<string>("preferencialmente por escrito");
  const [overtimePct, setOvertimePct] = useState<number>(
    company.extraHourPct || 50
  );
  const [agreementTerm, setAgreementTerm] = useState<string>("indeterminado");
  const [terminationNoticeDays, setTerminationNoticeDays] =
    useState<number>(30);

  // Campos de Comunicado
  const [hrDepartment, setHrDepartment] = useState<string>(
    "Departamento Pessoal / RH"
  );
  const [hrContact, setHrContact] = useState<string>(
    "atendimento presencial ou canal interno"
  );

  // Campos de Termo de Ciência
  const [deliveryDate, setDeliveryDate] = useState<string>(today);

  // UI state
  const [guidanceOpen, setGuidanceOpen] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) ?? null,
    [employees, selectedEmployeeId]
  );

  const selectedShift = useMemo(
    () => findShift(shifts, selectedEmployee?.defaultShiftId),
    [shifts, selectedEmployee]
  );

  function handleSelectEmployee(empId: string) {
    setSelectedEmployeeId(empId);
    const emp = employees.find((e) => e.id === empId) ?? null;
    const empShift = findShift(shifts, emp?.defaultShiftId);
    const empIs12x36 = emp?.regime === "ESCALA_12X36";
    const empWeekly = getDefaultWeeklyHours(emp, monthConfig.ruleMode);

    setOptMulher(emp?.isWoman ?? false);
    setOpt12x36(empIs12x36);
    setOpt8h24(monthConfig.allow8h24);
    setWeeklyHours(empWeekly);
    setDivisor(getDivisorForWeekly(empWeekly));
    setScheduleRows(
      buildDefaultScheduleRows(
        empShift,
        empWeekly,
        monthConfig.allow8h24,
        empIs12x36
      )
    );
  }

  function handleResetScheduleFromShift() {
    setScheduleRows(
      buildDefaultScheduleRows(selectedShift, weeklyHours, opt8h24, opt12x36)
    );
    toast.success("Quadro de horários restaurado com base no turno.");
  }

  function handleWeeklyHoursChange(nextVal: number) {
    const safe = Number.isFinite(nextVal) && nextVal > 0 ? nextVal : 42;
    setWeeklyHours(safe);
    setDivisor(getDivisorForWeekly(safe));
  }

  function handleToggle8h24(next: boolean) {
    setOpt8h24(next);
    if (template === "ADITIVO") {
      setScheduleRows(
        buildDefaultScheduleRows(selectedShift, weeklyHours, next, opt12x36)
      );
    }
  }

  function handleToggle12x36(next: boolean) {
    setOpt12x36(next);
    if (template === "ADITIVO") {
      setScheduleRows(
        buildDefaultScheduleRows(selectedShift, weeklyHours, opt8h24, next)
      );
    }
  }

  function updateScheduleRow(
    index: number,
    field: keyof DocumentScheduleRow,
    value: string
  ) {
    setScheduleRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function addScheduleRow() {
    setScheduleRows((prev) => [
      ...prev,
      {
        daysLabel: "Sábado",
        startTime: "08:00",
        breakRange: "Sem intervalo",
        endTime: "10:00",
        dailyHoursLabel: "2h00",
      },
    ]);
  }

  function removeScheduleRow(index: number) {
    setScheduleRows((prev) => prev.filter((_, idx) => idx !== index));
  }

  const payload: DocumentGeneratePayload = useMemo(
    () => ({
      template,
      companyId: company.id,
      employeeId: TEMPLATE_META[template].requiresEmployee
        ? selectedEmployeeId || null
        : null,
      cityState: cityState.trim() || company.cityState,
      issueDate: issueDate || today,
      effectiveDate: effectiveDate || "2026-12-16",
      referenceMonth: referenceMonth || yearMonth,
      optRevezamento,
      optMulher,
      opt8h24,
      opt8h24Basis,
      collectiveAgreementNumber: collectiveAgreementNumber.trim() || undefined,
      collectiveAgreementDate: collectiveAgreementDate || undefined,
      opt12x36,
      scheduleRows,
      weeklyHours,
      divisor,
      compensationNoticeHours,
      compensationNoticeMethod: compensationNoticeMethod.trim() || undefined,
      overtimePct,
      agreementTerm: agreementTerm.trim() || undefined,
      terminationNoticeDays,
      hrDepartment: hrDepartment.trim() || undefined,
      hrContact: hrContact.trim() || undefined,
      deliveryDate: deliveryDate || issueDate || today,
      useCustomLogo: Boolean(useCustomLogo && company.logoDataUrl),
      customLogoDataUrl:
        useCustomLogo && company.logoDataUrl ? company.logoDataUrl : null,
    }),
    [
      template,
      company.id,
      company.cityState,
      company.logoDataUrl,
      useCustomLogo,
      selectedEmployeeId,
      cityState,
      issueDate,
      effectiveDate,
      referenceMonth,
      yearMonth,
      optRevezamento,
      optMulher,
      opt8h24,
      opt8h24Basis,
      collectiveAgreementNumber,
      collectiveAgreementDate,
      opt12x36,
      scheduleRows,
      weeklyHours,
      divisor,
      compensationNoticeHours,
      compensationNoticeMethod,
      overtimePct,
      agreementTerm,
      terminationNoticeDays,
      hrDepartment,
      hrContact,
      deliveryDate,
      today,
    ]
  );

  const renderedDoc = useMemo(
    () =>
      buildRenderedDocument({
        template,
        company,
        employee: TEMPLATE_META[template].requiresEmployee
          ? selectedEmployee
          : null,
        shift: selectedShift,
        payload,
        monthConfig,
      }),
    [template, company, selectedEmployee, selectedShift, payload, monthConfig]
  );

  const guidanceItems = useMemo(() => getTemplateGuidance(template), [template]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await processLogoFile(file);
      if (onUpdateCompanyLogo) {
        await onUpdateCompanyLogo(dataUrl);
      }
      setUseCustomLogo(true);
      toast.success("Logomarca atualizada nos documentos e impressões!");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar a logomarca."
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleResetLogoToInovare() {
    setUploadingLogo(true);
    try {
      if (onUpdateCompanyLogo) {
        await onUpdateCompanyLogo(null);
      }
      setUseCustomLogo(false);
      toast.info("Logomarca restaurada para o padrão Inovare Contabilidade.");
    } catch {
      toast.error("Não foi possível remover a logomarca.");
    } finally {
      setUploadingLogo(false);
    }
  }

  const activeLogoSrc =
    useCustomLogo && company.logoDataUrl
      ? company.logoDataUrl
      : "/images/logo-inovare-dark.svg";
  const usingCustomLogo = Boolean(useCustomLogo && company.logoDataUrl);

  async function handleDownloadDocx() {
    setIsDownloading(true);
    try {
      const response = await fetch("/api/documents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let message = "Não foi possível gerar o arquivo .docx.";
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) message = errJson.error;
        } catch {
          // fallback genérico
        }
        toast.error(message);
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? `${renderedDoc.fileNameSlug}.docx`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast.success("Documento .docx gerado com sucesso!", {
        description: filename,
      });
    } catch {
      toast.error("Erro de rede ao tentar gerar o documento.");
    } finally {
      setIsDownloading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const activeMeta = TEMPLATE_META[template];
  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 shadow-sm transition-colors placeholder:text-slate-400 focus:border-[#0D3B77] focus:outline-none focus:ring-2 focus:ring-[#0D3B77]/20";
  const labelClass = "mb-1 block text-[11px] font-semibold text-slate-700";

  return (
    <div className="space-y-5">
      {/* Regras de impressão limpas para a folha A4 */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 14mm 15mm;
          }
          body * {
            visibility: hidden !important;
          }
          .print-document-sheet,
          .print-document-sheet * {
            visibility: visible !important;
          }
          .print-document-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>

      {/* Seletor dos 4 Modelos */}
      <section className="print:hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0D3B77]">
              Central de Documentos Trabalhistas
            </h2>
            <p className="text-xs text-slate-600">
              Escolha o modelo, personalize as cláusulas condicionais e baixe em
              Word editável (.docx) ou PDF.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0D3B77]/20 bg-[#0D3B77]/5 px-3 py-1 text-[11px] font-semibold text-[#0D3B77]">
            <FileText className="h-3.5 w-3.5 text-[#E4770C]" />
            EC nº 141/2026 · Modelos oficiais
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TEMPLATE_ORDER.map((tplKey) => {
            const meta = TEMPLATE_META[tplKey];
            const Icon = TEMPLATE_ICONS[tplKey];
            const isSelected = template === tplKey;
            return (
              <motion.button
                key={tplKey}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setTemplate(tplKey)}
                className={`group relative flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                  isSelected
                    ? "border-[#0D3B77] bg-white shadow-md ring-1 ring-[#0D3B77]/20"
                    : "border-slate-200 bg-white hover:border-[#0D3B77]/40 hover:shadow-sm"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="activeDocAccent"
                    className="absolute inset-x-0 top-0 h-1 rounded-t-xl bg-gradient-to-r from-[#0D3B77] to-[#E4770C]"
                  />
                )}
                <div className="flex w-full items-start justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                      isSelected
                        ? "bg-[#0D3B77] text-white"
                        : "bg-slate-100 text-[#0D3B77] group-hover:bg-[#0D3B77]/10"
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      isSelected
                        ? "bg-[#E4770C]/15 text-[#b85d05]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {meta.badge}
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-bold text-[#0D3B77]">
                  {meta.shortTitle}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                  {meta.subtitle}
                </p>
                {isSelected && (
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-[#A84F00]">
                    <CheckCircle2 className="h-3 w-3" />
                    Selecionado
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Grid Principal: Painel de Configuração + Preview A4 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Painel Esquerdo: Configurações */}
        <aside className="space-y-4 print:hidden xl:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[#0D3B77]">
                  Configurar {activeMeta.shortTitle}
                </h3>
                <p className="text-[11px] text-slate-500">
                  As alterações refletem em tempo real no preview ao lado.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Logomarca do cabeçalho */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Logomarca do cabeçalho
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      usingCustomLogo
                        ? "bg-[#0D3B77]/10 text-[#0D3B77]"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {usingCustomLogo ? "Personalizada" : "Padrão Inovare"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-28 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeLogoSrc}
                      alt={usingCustomLogo ? company.name : INOVARE_BRAND.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#0D3B77]/30 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0D3B77] transition-colors hover:bg-[#0D3B77]/5 disabled:opacity-60"
                    >
                      {uploadingLogo ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      {company.logoDataUrl ? "Trocar logo" : "Enviar logo"}
                    </button>
                    {company.logoDataUrl && (
                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={handleResetLogoToInovare}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                        title="Remover logomarca da empresa e voltar ao padrão Inovare"
                      >
                        <X className="h-3 w-3" />
                        Padrão Inovare
                      </button>
                    )}
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </div>
                </div>

                {company.logoDataUrl && (
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
                    <input
                      type="checkbox"
                      checked={useCustomLogo}
                      onChange={(e) => setUseCustomLogo(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0D3B77] focus:ring-[#0D3B77]"
                    />
                    Exibir logomarca da empresa neste documento
                  </label>
                )}
                <p className="text-[10px] text-slate-500">
                  PNG, JPG, WebP ou SVG (até 500 KB). Aplicada no preview, PDF e .docx.
                </p>
              </div>

              {/* Seleção de Colaborador */}
              {activeMeta.requiresEmployee && (
                <div>
                  <label htmlFor="doc-employee" className={labelClass}>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#0D3B77]" />
                      Colaborador(a)
                    </span>
                  </label>
                  <select
                    id="doc-employee"
                    value={selectedEmployeeId}
                    onChange={(e) => handleSelectEmployee(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">
                      Emitir em branco (campos para preenchimento)
                    </option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                        {emp.role ? ` — ${emp.role}` : ""}
                        {emp.regime === "ESCALA_12X36" ? " (12×36)" : ""}
                      </option>
                    ))}
                  </select>
                  {selectedEmployee && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                      {selectedEmployee.isWoman && (
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-[#0D3B77]">
                          Art. 386 CLT pré-marcado
                        </span>
                      )}
                      {selectedEmployee.regime === "ESCALA_12X36" && (
                        <span className="rounded bg-orange-50 px-2 py-0.5 font-medium text-[#b85d05]">
                          Escala 12×36 detectada
                        </span>
                      )}
                      {selectedShift && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                          Turno padrão: {selectedShift.code} ({selectedShift.startTime}–
                          {selectedShift.endTime})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Dados de Emissão */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="doc-city" className={labelClass}>
                    Cidade/UF
                  </label>
                  <input
                    id="doc-city"
                    type="text"
                    value={cityState}
                    onChange={(e) => setCityState(e.target.value)}
                    placeholder="Garanhuns/PE"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="doc-issue-date" className={labelClass}>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-[#0D3B77]" />
                      Data de emissão
                    </span>
                  </label>
                  <input
                    id="doc-issue-date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {template !== "TERMO_CIENCIA" ? (
                  <div>
                    <label htmlFor="doc-effective-date" className={labelClass}>
                      Início da vigência
                    </label>
                    <input
                      id="doc-effective-date"
                      type="date"
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="doc-ref-month" className={labelClass}>
                      Mês de referência
                    </label>
                    <input
                      id="doc-ref-month"
                      type="month"
                      value={referenceMonth}
                      onChange={(e) => setReferenceMonth(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              {/* Opções específicas do Termo Aditivo */}
              {template === "ADITIVO" && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="doc-weekly-hours" className={labelClass}>
                        Carga horária semanal
                      </label>
                      <input
                        id="doc-weekly-hours"
                        type="number"
                        min={1}
                        max={48}
                        step={1}
                        value={weeklyHours}
                        onChange={(e) =>
                          handleWeeklyHoursChange(Number(e.target.value))
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="doc-divisor" className={labelClass}>
                        Divisor mensal
                      </label>
                      <input
                        id="doc-divisor"
                        type="number"
                        min={1}
                        max={300}
                        step={1}
                        value={divisor}
                        onChange={(e) =>
                          setDivisor(Math.max(1, Number(e.target.value) || 210))
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* Cláusulas Condicionais */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Cláusulas condicionais
                    </p>
                    <ToggleSwitch
                      id="opt-revezamento"
                      checked={optRevezamento}
                      onChange={setOptRevezamento}
                      label="Escala em revezamento"
                      badge="(OPÇÃO)"
                      description="Adiciona parágrafo único permitindo revezamento com divulgação prévia."
                    />
                    <ToggleSwitch
                      id="opt-mulher"
                      checked={optMulher}
                      onChange={setOptMulher}
                      label="Folga dominical quinzenal (CLT art. 386)"
                      badge="(OPÇÃO)"
                      description="Auto-preenchido quando o cadastro indica colaboradora mulher."
                    />
                    <ToggleSwitch
                      id="opt-8h24"
                      checked={opt8h24}
                      onChange={handleToggle8h24}
                      label="Jornada diária de até 8h24 (seg–sex)"
                      badge="(OPÇÃO)"
                      description="Inclui cláusula específica e renumera automaticamente as demais cláusulas."
                    />

                    {opt8h24 && (
                      <div className="ml-2 space-y-2.5 rounded-lg border border-[#E4770C]/30 bg-orange-50/50 p-3">
                        <p className="text-[11px] font-semibold text-[#b85d05]">
                          Fundamento da jornada de 8h24
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setOpt8h24Basis("STF")}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              opt8h24Basis === "STF"
                                ? "border-[#0D3B77] bg-[#0D3B77] text-white"
                                : "border-slate-300 bg-white text-slate-700 hover:border-[#0D3B77]/50"
                            }`}
                          >
                            Liminar STF (ADIs 8.041/8.042)
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpt8h24Basis("COLETIVA")}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              opt8h24Basis === "COLETIVA"
                                ? "border-[#0D3B77] bg-[#0D3B77] text-white"
                                : "border-slate-300 bg-white text-slate-700 hover:border-[#0D3B77]/50"
                            }`}
                          >
                            Convenção Coletiva
                          </button>
                        </div>
                        {opt8h24Basis === "COLETIVA" && (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="doc-cct-number"
                                className={labelClass}
                              >
                                Nº da CCT / ACT
                              </label>
                              <input
                                id="doc-cct-number"
                                type="text"
                                value={collectiveAgreementNumber}
                                onChange={(e) =>
                                  setCollectiveAgreementNumber(e.target.value)
                                }
                                placeholder="Ex.: PE000123/2026"
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="doc-cct-date"
                                className={labelClass}
                              >
                                Data da assinatura
                              </label>
                              <input
                                id="doc-cct-date"
                                type="date"
                                value={collectiveAgreementDate}
                                onChange={(e) =>
                                  setCollectiveAgreementDate(e.target.value)
                                }
                                className={inputClass}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tabela de horários editável */}
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Quadro de horários
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleResetScheduleFromShift}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:border-[#0D3B77]/40 hover:text-[#0D3B77]"
                          title="Restaurar horários do turno padrão"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restaurar
                        </button>
                        <button
                          type="button"
                          onClick={addScheduleRow}
                          className="inline-flex items-center gap-1 rounded-md bg-[#0D3B77] px-2 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-[#092243]"
                        >
                          <Plus className="h-3 w-3" />
                          Linha
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {scheduleRows.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-2"
                        >
                          <div className="mb-1.5 flex items-center gap-2">
                            <input
                              type="text"
                              value={row.daysLabel}
                              onChange={(e) =>
                                updateScheduleRow(idx, "daysLabel", e.target.value)
                              }
                              placeholder="Ex.: Segunda a sexta-feira"
                              className={inputClass}
                            />
                            {scheduleRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeScheduleRow(idx)}
                                className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                                title="Remover linha"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-[0.9fr_1.7fr_0.9fr_0.85fr] gap-1.5">
                            <div>
                              <span className="block text-[9px] font-medium text-slate-500">
                                Entrada
                              </span>
                              <input
                                type="text"
                                value={row.startTime}
                                onChange={(e) =>
                                  updateScheduleRow(idx, "startTime", e.target.value)
                                }
                                placeholder="08:00"
                                className={`${inputClass} px-1.5 py-1 text-[11px]`}
                              />
                            </div>
                            <div>
                              <span className="block text-[9px] font-medium text-slate-500">
                                Intervalo
                              </span>
                              <input
                                type="text"
                                value={row.breakRange}
                                onChange={(e) =>
                                  updateScheduleRow(
                                    idx,
                                    "breakRange",
                                    e.target.value
                                  )
                                }
                                placeholder="12:00 às 13:00"
                                className={`${inputClass} px-1.5 py-1 text-[11px]`}
                              />
                            </div>
                            <div>
                              <span className="block text-[9px] font-medium text-slate-500">
                                Saída
                              </span>
                              <input
                                type="text"
                                value={row.endTime}
                                onChange={(e) =>
                                  updateScheduleRow(idx, "endTime", e.target.value)
                                }
                                placeholder="17:24"
                                className={`${inputClass} px-1.5 py-1 text-[11px]`}
                              />
                            </div>
                            <div>
                              <span className="block text-[9px] font-medium text-slate-500">
                                Horas/dia
                              </span>
                              <input
                                type="text"
                                value={row.dailyHoursLabel}
                                onChange={(e) =>
                                  updateScheduleRow(
                                    idx,
                                    "dailyHoursLabel",
                                    e.target.value
                                  )
                                }
                                placeholder="8h24"
                                className={`${inputClass} px-1.5 py-1 text-[11px]`}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Opções específicas do Acordo de Compensação */}
              {template === "COMPENSACAO" && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="comp-notice-h" className={labelClass}>
                        Aviso prévio (horas)
                      </label>
                      <input
                        id="comp-notice-h"
                        type="number"
                        min={1}
                        max={720}
                        value={compensationNoticeHours}
                        onChange={(e) =>
                          setCompensationNoticeHours(
                            Math.max(1, Number(e.target.value) || 48)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="comp-overtime-pct" className={labelClass}>
                        Adicional de hora extra (%)
                      </label>
                      <input
                        id="comp-overtime-pct"
                        type="number"
                        min={0}
                        max={300}
                        value={overtimePct}
                        onChange={(e) =>
                          setOvertimePct(Math.max(0, Number(e.target.value) || 50))
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="comp-method" className={labelClass}>
                      Forma de comunicação prévia
                    </label>
                    <input
                      id="comp-method"
                      type="text"
                      value={compensationNoticeMethod}
                      onChange={(e) =>
                        setCompensationNoticeMethod(e.target.value)
                      }
                      placeholder="preferencialmente por escrito"
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="comp-term" className={labelClass}>
                        Prazo de vigência
                      </label>
                      <input
                        id="comp-term"
                        type="text"
                        value={agreementTerm}
                        onChange={(e) => setAgreementTerm(e.target.value)}
                        placeholder="indeterminado"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="comp-term-days" className={labelClass}>
                        Aviso rescisão (dias)
                      </label>
                      <input
                        id="comp-term-days"
                        type="number"
                        min={1}
                        max={180}
                        value={terminationNoticeDays}
                        onChange={(e) =>
                          setTerminationNoticeDays(
                            Math.max(1, Number(e.target.value) || 30)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Opções específicas do Comunicado */}
              {template === "COMUNICADO" && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <ToggleSwitch
                    id="com-opt-8h24"
                    checked={opt8h24}
                    onChange={handleToggle8h24}
                    label="Mencionar jornada de 8h24 (seg–sex)"
                    badge="(OPÇÃO)"
                    description="Inclui parágrafo explicando a opção de 8h24 para quem folga sábados e domingos."
                  />
                  {opt8h24 && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOpt8h24Basis("STF")}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                          opt8h24Basis === "STF"
                            ? "border-[#0D3B77] bg-[#0D3B77] text-white"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        Liminar STF
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpt8h24Basis("COLETIVA")}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                          opt8h24Basis === "COLETIVA"
                            ? "border-[#0D3B77] bg-[#0D3B77] text-white"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        CCT / ACT
                      </button>
                    </div>
                  )}
                  <div>
                    <label htmlFor="com-dept" className={labelClass}>
                      Setor responsável (dúvidas)
                    </label>
                    <input
                      id="com-dept"
                      type="text"
                      value={hrDepartment}
                      onChange={(e) => setHrDepartment(e.target.value)}
                      placeholder="Departamento Pessoal / RH"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="com-contact" className={labelClass}>
                      Canal de contato / telefone / e-mail
                    </label>
                    <input
                      id="com-contact"
                      type="text"
                      value={hrContact}
                      onChange={(e) => setHrContact(e.target.value)}
                      placeholder="rh@empresa.com.br ou ramal 102"
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {/* Opções específicas do Termo de Ciência */}
              {template === "TERMO_CIENCIA" && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div>
                    <label htmlFor="tc-delivery-date" className={labelClass}>
                      Data de entrega da escala
                    </label>
                    <input
                      id="tc-delivery-date"
                      type="date"
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <ToggleSwitch
                    id="tc-opt-12x36"
                    checked={opt12x36}
                    onChange={handleToggle12x36}
                    label="Escala em plantão 12×36"
                    badge="(OPÇÃO)"
                    description="Substitui o 1º item da declaração para citar plantões de 12h com 36h de descanso."
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card recolhível "Orientações práticas para o DP" — SOMENTE NA TELA */}
          <div className="print:hidden overflow-hidden rounded-xl border border-[#E4770C]/30 bg-orange-50/40">
            <button
              type="button"
              onClick={() => setGuidanceOpen((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-orange-50/70"
            >
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0D3B77]">
                <Lightbulb className="h-4 w-4 text-[#E4770C]" />
                Orientações práticas para o DP
                <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-500 ring-1 ring-slate-200">
                  Não sai no documento
                </span>
              </span>
              {guidanceOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>
            <AnimatePresence initial={false}>
              {guidanceOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <ul className="space-y-1.5 border-t border-[#E4770C]/20 px-4 py-3 text-[11.5px] leading-snug text-slate-700">
                    {guidanceItems.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E4770C]" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>

        {/* Painel Direito: Ações + Preview A4 fiel */}
        <section className="space-y-3 xl:col-span-7">
          {/* Barra de ações */}
          <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#0D3B77]">
                Preview A4 em tempo real
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {renderedDoc.fileNameSlug}.docx · Identidade{" "}
                {INOVARE_BRAND.shortName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0D3B77] hover:text-[#0D3B77]"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir / Salvar PDF
              </button>
              <button
                type="button"
                disabled={isDownloading}
                onClick={handleDownloadDocx}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D3B77] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#092243] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#FE7001]" />
                )}
                {isDownloading ? "Gerando .docx..." : "Baixar .docx editável"}
              </button>
            </div>
          </div>

          {/* Folha A4 (Impressão e Visualização fiel ao .docx) */}
          <div className="overflow-x-auto pb-2 print:overflow-visible print:pb-0">
            <article className="print-document-sheet mx-auto flex min-h-[1040px] w-full max-w-[794px] flex-col rounded-xl border border-slate-200 bg-white px-8 py-8 shadow-md sm:px-12 sm:py-10">
              {/* Cabeçalho Institucional */}
              <header className="mb-6 flex items-center justify-between gap-4 border-b-2 border-[#E4770C] pb-3.5">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeLogoSrc}
                    alt={usingCustomLogo ? company.name : INOVARE_BRAND.name}
                    className="h-10 max-w-[180px] w-auto object-contain"
                  />
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#0D3B77]">
                    {usingCustomLogo ? company.name : INOVARE_BRAND.name}
                  </p>
                  <p className="text-[9.5px] italic text-slate-600">
                    {usingCustomLogo
                      ? INOVARE_BRAND.shortName
                      : INOVARE_BRAND.tagline}
                  </p>
                </div>
              </header>

              {/* Título do Documento */}
              <div className="mb-5 border-b border-[#E4770C]/60 pb-3 text-center">
                <h1 className="text-[15px] font-bold uppercase tracking-wide text-[#0D3B77]">
                  {renderedDoc.title}
                </h1>
                <p className="mt-1 text-[11px] italic text-slate-600">
                  {renderedDoc.subtitle}
                </p>
              </div>

              {/* Corpo do Documento */}
              <div className="flex-1">
                {renderedDoc.blocks.map((block, idx) =>
                  renderPreviewBlock(block, idx)
                )}
              </div>

              {/* Rodapé Institucional */}
              <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 pt-2.5 text-[9.5px] text-slate-500">
                <span>
                  <strong className="font-semibold text-[#0D3B77]">
                    {INOVARE_BRAND.website}
                  </strong>{" "}
                  · Modelo de referência · adapte à convenção coletiva da
                  categoria
                </span>
                <span className="font-medium text-[#0D3B77]">
                  {renderedDoc.reference}
                </span>
              </footer>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}
