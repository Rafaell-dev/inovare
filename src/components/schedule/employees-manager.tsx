"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { formatBRL, formatDateBR } from "@/lib/utils";
import type { EmployeeDTO, EmployeeRegime, ShiftDTO } from "@/types/domain";

export interface EmployeeFormValues {
  id?: string;
  name: string;
  cpf: string;
  role: string;
  admissionDate: string;
  salary: number;
  customWeeklyHours: number | null;
  defaultShiftId: string | null;
  isWoman: boolean;
  regime: EmployeeRegime;
}

export const REGIME_LABELS: Record<
  EmployeeRegime,
  { label: string; short: string; description: string }
> = {
  COMUM: {
    label: "Comum (EC 141: 44h → 42h → 40h)",
    short: "Comum",
    description: "Segue a redução gradual geral e 2 folgas semanais.",
  },
  ESCALA_12X36: {
    label: "Escala 12×36 (Art. 59-A CLT)",
    short: "12×36",
    description: "12h de trabalho por 36h de descanso; sem redução para 40h.",
  },
  TELEMARKETING: {
    label: "Telemarketing / NR-17 (Portaria MTE 2.141/2026)",
    short: "Telemarketing",
    description: "Jornada reduzida de 6h/dia e 36h semanais.",
  },
  JORNADA_ESPECIAL: {
    label: "Jornada especial legal (Portaria MTE 2.141/2026)",
    short: "Especial",
    description: "Ex.: bancários, jornalistas, telefonistas, professores.",
  },
  FORA_DA_BASE: {
    label: "Fora da base / Art. 62 CLT (Portaria MTE 2.141/2026)",
    short: "Fora da base",
    description: "Externos sem controle, cargos de confiança ou teletrabalho por produção.",
  },
};

interface EmployeesManagerProps {
  employees: EmployeeDTO[];
  shifts: ShiftDTO[];
  onSaveEmployee: (values: EmployeeFormValues) => Promise<void>;
  onDeleteEmployee: (employeeId: string) => Promise<void>;
}

const EMPTY_EMPLOYEE: EmployeeFormValues = {
  name: "",
  cpf: "",
  role: "",
  admissionDate: "",
  salary: 2000,
  customWeeklyHours: null,
  defaultShiftId: null,
  isWoman: false,
  regime: "COMUM",
};

function formatCPF(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function EmployeesManager({
  employees,
  shifts,
  onSaveEmployee,
  onDeleteEmployee,
}: EmployeesManagerProps) {
  const [form, setForm] = useState<EmployeeFormValues>(EMPTY_EMPLOYEE);
  const [customHoursText, setCustomHoursText] = useState("");
  const [saving, setSaving] = useState(false);

  function startEdit(emp: EmployeeDTO) {
    setForm({
      id: emp.id,
      name: emp.name,
      cpf: emp.cpf,
      role: emp.role,
      admissionDate: emp.admissionDate,
      salary: emp.salary,
      customWeeklyHours: emp.customWeeklyHours,
      defaultShiftId: emp.defaultShiftId,
      isWoman: emp.isWoman,
      regime: emp.regime,
    });
    setCustomHoursText(
      emp.customWeeklyHours !== null ? String(emp.customWeeklyHours) : ""
    );
  }

  function resetForm() {
    setForm(EMPTY_EMPLOYEE);
    setCustomHoursText("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const parsedCustom = customHoursText.trim()
        ? Number(customHoursText.replace(",", "."))
        : null;
      await onSaveEmployee({
        ...form,
        name: form.name.trim(),
        cpf: form.cpf.trim(),
        role: form.role.trim(),
        salary: Math.max(0, Number(form.salary) || 0),
        customWeeklyHours:
          parsedCustom !== null && Number.isFinite(parsedCustom) && parsedCustom > 0
            ? parsedCustom
            : null,
        defaultShiftId: form.defaultShiftId || null,
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  }

  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 text-[#b85a00]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Funcionários</CardTitle>
              <CardDescription>
                Cadastre os colaboradores com salário, turno padrão e regime
                legal conforme a EC 141/2026 e a Portaria MTE 2.141/2026.
              </CardDescription>
            </div>
          </div>
          <Badge variant="orangeSoft" className="tabular-nums">
            {employees.length}{" "}
            {employees.length === 1 ? "colaborador" : "colaboradores"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-muted/40 p-4 space-y-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label htmlFor="emp-name">Nome completo *</Label>
              <Input
                id="emp-name"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Ex.: Maria Souza"
                required
                className="h-9 bg-white"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="emp-cpf">CPF</Label>
              <Input
                id="emp-cpf"
                value={form.cpf}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cpf: formatCPF(e.target.value) }))
                }
                placeholder="000.000.000-00"
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="emp-role">Cargo / Função</Label>
              <Input
                id="emp-role"
                value={form.role}
                onChange={(e) =>
                  setForm((p) => ({ ...p, role: e.target.value }))
                }
                placeholder="Ex.: Atendente"
                className="h-9 bg-white"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="emp-adm">Data de admissão</Label>
              <Input
                id="emp-adm"
                type="date"
                value={form.admissionDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, admissionDate: e.target.value }))
                }
                className="h-9 bg-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <Label htmlFor="emp-salary">Salário mensal (R$)</Label>
              <Input
                id="emp-salary"
                type="number"
                step="0.01"
                min={0}
                value={form.salary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, salary: Number(e.target.value) }))
                }
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="emp-custom-hours"
                title="Opcional — preencha apenas se menor que a jornada da lei"
              >
                Jornada (h/sem)
              </Label>
              <Input
                id="emp-custom-hours"
                type="number"
                step="0.5"
                min={1}
                max={44}
                value={customHoursText}
                onChange={(e) => setCustomHoursText(e.target.value)}
                placeholder="Padrão da lei"
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="emp-shift">Turno padrão</Label>
              <NativeSelect
                id="emp-shift"
                value={form.defaultShiftId ?? ""}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultShiftId: e.target.value || null,
                  }))
                }
                className="h-9 bg-white"
              >
                <option value="">Sem turno padrão</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name} ({s.startTime}–{s.endTime})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1">
              <Label htmlFor="emp-regime">Regime (MTE 2.141/2026)</Label>
              <NativeSelect
                id="emp-regime"
                value={form.regime}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    regime: e.target.value as EmployeeRegime,
                  }))
                }
                className="h-9 bg-white"
              >
                {(Object.keys(REGIME_LABELS) as EmployeeRegime[]).map((key) => (
                  <option key={key} value={key}>
                    {REGIME_LABELS[key].label}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label
              htmlFor="emp-is-woman"
              className="inline-flex items-center gap-2 cursor-pointer select-none rounded-lg border border-border bg-white px-3 py-1.5 text-sm"
            >
              <Checkbox
                id="emp-is-woman"
                checked={form.isWoman}
                onCheckedChange={(checked) =>
                  setForm((p) => ({ ...p, isWoman: checked === true }))
                }
              />
              <span className="font-medium text-inovare-deep">
                Mulher (aplica regra do domingo — Art. 386 CLT)
              </span>
            </label>

            <div className="flex items-center gap-2">
              {form.id && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-white"
                  onClick={resetForm}
                >
                  <X className="h-4 w-4" />
                  Cancelar edição
                </Button>
              )}
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : form.id ? (
                  <>
                    <Check className="h-4 w-4" />
                    Salvar alterações
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Adicionar funcionário
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>

        {/* Tabela de funcionários */}
        {employees.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
            Nenhum funcionário cadastrado nesta empresa ainda.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Colaborador
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">Cargo</th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Salário
                  </th>
                  <th className="px-4 py-2.5 text-center font-semibold">
                    Turno padrão
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Regime & Flags
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {employees.map((emp, idx) => {
                  const defaultShift = emp.defaultShiftId
                    ? shiftMap.get(emp.defaultShiftId)
                    : undefined;
                  return (
                    <motion.tr
                      key={emp.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.025 }}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-inovare-deep">
                          {emp.name}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {emp.cpf || "CPF não informado"}
                          {emp.admissionDate &&
                            ` · Adm. ${formatDateBR(emp.admissionDate)}`}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-foreground">
                        {emp.role || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-inovare-deep">
                        {formatBRL(emp.salary)}
                        {emp.customWeeklyHours !== null && (
                          <div className="text-[11px] font-normal text-muted-foreground">
                            Contrato {emp.customWeeklyHours}h/sem
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {defaultShift ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                            <span>{defaultShift.code}</span>
                            <span className="font-normal text-inovare-slate tabular-nums">
                              {defaultShift.startTime}–{defaultShift.endTime}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge
                            variant={
                              emp.regime === "COMUM"
                                ? "navySoft"
                                : emp.regime === "ESCALA_12X36"
                                  ? "purple"
                                  : emp.regime === "FORA_DA_BASE"
                                    ? "outline"
                                    : "warning"
                            }
                            className="text-[11px]"
                          >
                            {REGIME_LABELS[emp.regime].short}
                          </Badge>
                          {emp.isWoman && (
                            <Badge variant="orangeSoft" className="text-[11px]">
                              CLT 386
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => startEdit(emp)}
                            title="Editar funcionário"
                          >
                            <Pencil className="h-3.5 w-3.5 text-primary" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => onDeleteEmployee(emp.id)}
                            title="Excluir funcionário"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
