"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  Plus,
  Pencil,
  Trash2,
  Moon,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { calculateShiftMetrics, formatMinutes } from "@/core/labor-rules";
import type { ShiftDTO } from "@/types/domain";

export interface ShiftFormValues {
  id?: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}

interface ShiftsManagerProps {
  shifts: ShiftDTO[];
  onSaveShift: (values: ShiftFormValues) => Promise<void>;
  onDeleteShift: (shiftId: string) => Promise<void>;
}

const EMPTY_SHIFT: ShiftFormValues = {
  code: "",
  name: "",
  startTime: "08:00",
  endTime: "17:00",
  breakMinutes: 60,
};

export function ShiftsManager({
  shifts,
  onSaveShift,
  onDeleteShift,
}: ShiftsManagerProps) {
  const [form, setForm] = useState<ShiftFormValues>(EMPTY_SHIFT);
  const [saving, setSaving] = useState(false);

  const previewMetrics = calculateShiftMetrics(
    form.startTime,
    form.endTime,
    Number(form.breakMinutes) || 0
  );

  function startEdit(shift: ShiftDTO) {
    setForm({
      id: shift.id,
      code: shift.code,
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      breakMinutes: shift.breakMinutes,
    });
  }

  function resetForm() {
    setForm(EMPTY_SHIFT);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return;
    setSaving(true);
    try {
      await onSaveShift({
        ...form,
        code: form.code.trim().toUpperCase().slice(0, 4),
        name: form.name.trim(),
        breakMinutes: Math.max(0, Number(form.breakMinutes) || 0),
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Turnos cadastrados</CardTitle>
              <CardDescription>
                Configure siglas rápidas para marcar no mapa do mês. Turnos que
                cruzam a meia-noite são detectados automaticamente.
              </CardDescription>
            </div>
          </div>
          <Badge variant="navySoft" className="tabular-nums">
            {shifts.length} {shifts.length === 1 ? "turno" : "turnos"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Formulário inline */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-muted/40 p-4 space-y-3"
        >
          <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-12 gap-3 items-end">
            <div className="col-span-1 sm:col-span-1 lg:col-span-1 space-y-1">
              <Label htmlFor="shift-code">Sigla *</Label>
              <Input
                id="shift-code"
                value={form.code}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    code: e.target.value.toUpperCase().slice(0, 4),
                  }))
                }
                placeholder="M"
                maxLength={4}
                required
                className="h-9 bg-white text-center font-bold uppercase"
              />
            </div>

            <div className="col-span-1 sm:col-span-3 lg:col-span-3 space-y-1">
              <Label htmlFor="shift-name">Nome do turno *</Label>
              <Input
                id="shift-name"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Ex.: Comercial"
                required
                className="h-9 bg-white"
              />
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-2 space-y-1">
              <Label htmlFor="shift-start">Entrada</Label>
              <Input
                id="shift-start"
                type="time"
                value={form.startTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, startTime: e.target.value }))
                }
                required
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-2 space-y-1">
              <Label htmlFor="shift-end">Saída</Label>
              <Input
                id="shift-end"
                type="time"
                value={form.endTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, endTime: e.target.value }))
                }
                required
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-2 space-y-1">
              <Label htmlFor="shift-break">Intervalo (min)</Label>
              <Input
                id="shift-break"
                type="number"
                min={0}
                max={240}
                value={form.breakMinutes}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    breakMinutes: Number(e.target.value),
                  }))
                }
                className="h-9 bg-white tabular-nums"
              />
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-2 flex items-center gap-1.5">
              <Button
                type="submit"
                size="sm"
                className="h-9 flex-1"
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : form.id ? (
                  <>
                    <Check className="h-4 w-4" />
                    Salvar
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </>
                )}
              </Button>
              {form.id && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  className="h-9 w-9 bg-white"
                  onClick={resetForm}
                  title="Cancelar edição"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Prévia instantânea do cálculo */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
            <span>
              Carga líquida calculada:{" "}
              <strong className="text-inovare-deep tabular-nums">
                {formatMinutes(previewMetrics.workedMinutes)}
              </strong>
            </span>
            {previewMetrics.nightClockMinutes > 0 && (
              <Badge variant="purple" className="text-[11px]">
                <Moon className="h-3 w-3" />
                Noturno: {formatMinutes(previewMetrics.nightClockMinutes)}
                {previewMetrics.nightReducedMinutes > 0 &&
                  ` (+${formatMinutes(previewMetrics.nightReducedMinutes)} reduz.)`}
              </Badge>
            )}
            {previewMetrics.crossesMidnight && (
              <Badge variant="navySoft" className="text-[11px]">
                Cruza meia-noite
              </Badge>
            )}
          </div>
        </form>

        {/* Tabela de turnos */}
        {shifts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
            Nenhum turno cadastrado ainda. Use o formulário acima para criar o
            primeiro turno.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Sigla</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Nome</th>
                  <th className="px-4 py-2.5 text-center font-semibold">
                    Horário
                  </th>
                  <th className="px-4 py-2.5 text-center font-semibold">
                    Intervalo
                  </th>
                  <th className="px-4 py-2.5 text-center font-semibold">
                    Horas líquidas
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Observações
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shifts.map((shift, idx) => {
                  const m = calculateShiftMetrics(
                    shift.startTime,
                    shift.endTime,
                    shift.breakMinutes
                  );
                  return (
                    <motion.tr
                      key={shift.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <span className="inline-flex h-7 min-w-8 items-center justify-center rounded-md bg-primary px-2 text-xs font-bold text-white">
                          {shift.code}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-inovare-deep">
                        {shift.name}
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums text-foreground">
                        {shift.startTime} – {shift.endTime}
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums text-muted-foreground">
                        {shift.breakMinutes} min
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums">
                        <div className="font-semibold text-primary">
                          {formatMinutes(m.workedMinutes)}
                        </div>
                        {m.nightReducedMinutes > 0 && (
                          <div className="text-[11px] font-medium text-violet-700">
                            {formatMinutes(m.effectiveWorkedMinutes)} reduz.
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {m.crossesMidnight && (
                            <Badge variant="purple" className="text-[11px]">
                              <Moon className="h-3 w-3" />
                              Cruza meia-noite
                            </Badge>
                          )}
                          {!m.crossesMidnight && m.nightClockMinutes > 0 && (
                            <Badge variant="info" className="text-[11px]">
                              <Moon className="h-3 w-3" />
                              Trecho noturno
                            </Badge>
                          )}
                          {!m.crossesMidnight && m.nightClockMinutes === 0 && (
                            <span className="text-xs text-muted-foreground">
                              Diurno
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => startEdit(shift)}
                            title="Editar turno"
                          >
                            <Pencil className="h-3.5 w-3.5 text-primary" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => onDeleteShift(shift.id)}
                            title="Excluir turno"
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
