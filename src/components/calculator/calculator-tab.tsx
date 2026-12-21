"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, Clock, Moon, Save, Loader2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import {
  calculateHourlyValues,
  calculateNightPay,
  calculateOvertime,
} from "@/core/labor-rules";
import { formatBRL } from "@/lib/utils";
import type { CompanyDTO, NightMode } from "@/types/domain";

interface CalculatorTabProps {
  company: CompanyDTO;
  onSaveCalcSettings: (settings: {
    extraHourPct: number;
    nightExtraPct: number;
    nightMode: NightMode;
  }) => Promise<void>;
}

export function CalculatorTab({
  company,
  onSaveCalcSettings,
}: CalculatorTabProps) {
  const [salary, setSalary] = useState(2200);
  const [customDivisorText, setCustomDivisorText] = useState("");
  const [overtimeHours, setOvertimeHours] = useState(10);
  const [extraHourPct, setExtraHourPct] = useState(company.extraHourPct);
  const [overtimeDivisor, setOvertimeDivisor] = useState(210);

  const [nightHours, setNightHours] = useState(20);
  const [nightExtraPct, setNightExtraPct] = useState(company.nightExtraPct);
  const [nightMode, setNightMode] = useState<NightMode>(company.nightMode);
  const [nightDivisor, setNightDivisor] = useState(210);

  const [saving, setSaving] = useState(false);

  // Sincroniza quando troca de empresa
  useEffect(() => {
    setExtraHourPct(company.extraHourPct);
    setNightExtraPct(company.nightExtraPct);
    setNightMode(company.nightMode);
  }, [company.id, company.extraHourPct, company.nightExtraPct, company.nightMode]);

  const parsedCustomDivisor = useMemo(() => {
    const n = Number(customDivisorText.replace(",", "."));
    return customDivisorText.trim() && Number.isFinite(n) && n > 0 ? n : null;
  }, [customDivisorText]);

  const hourly = useMemo(
    () => calculateHourlyValues(Math.max(0, salary || 0), parsedCustomDivisor),
    [salary, parsedCustomDivisor]
  );

  const overtime = useMemo(
    () =>
      calculateOvertime(
        Math.max(0, salary || 0),
        Math.max(1, overtimeDivisor || 210),
        Math.max(0, overtimeHours || 0),
        Math.max(0, extraHourPct || 0)
      ),
    [salary, overtimeDivisor, overtimeHours, extraHourPct]
  );

  const night = useMemo(
    () =>
      calculateNightPay(
        Math.max(0, salary || 0),
        Math.max(1, nightDivisor || 210),
        Math.max(0, nightHours || 0),
        Math.max(0, nightExtraPct || 0),
        nightMode
      ),
    [salary, nightDivisor, nightHours, nightExtraPct, nightMode]
  );

  const dirty =
    extraHourPct !== company.extraHourPct ||
    nightExtraPct !== company.nightExtraPct ||
    nightMode !== company.nightMode;

  async function handleSaveSettings() {
    setSaving(true);
    try {
      await onSaveCalcSettings({
        extraHourPct: Math.max(0, Number(extraHourPct) || 50),
        nightExtraPct: Math.max(0, Number(nightExtraPct) || 20),
        nightMode,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Barra de parâmetros salvos na empresa */}
      <Card className="border-primary/20 bg-gradient-to-r from-white to-[#F4F8FD]">
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h3 className="font-heading text-base font-bold text-inovare-deep">
              Parâmetros salariais da empresa: {company.name}
            </h3>
            <p className="text-xs text-muted-foreground">
              O percentual de hora extra, adicional noturno e regime noturno
              salvos aqui também são usados nas estimativas da Escala.
            </p>
          </div>
          <Button
            size="sm"
            variant={dirty ? "secondary" : "outline"}
            onClick={handleSaveSettings}
            disabled={saving}
            className="shrink-0"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {dirty ? "Salvar percentuais na empresa" : "Percentuais salvos"}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Seção 1: Valor da hora na transição 220 -> 210 -> 200 */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>1. Valor da hora na transição</CardTitle>
              <CardDescription>
                O salário mensal não reduz. Com divisores menores (220 → 210 →
                200), cada hora trabalhada passa a valer mais.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="calc-salary">Salário mensal (R$)</Label>
              <Input
                id="calc-salary"
                type="number"
                step="0.01"
                min={0}
                value={salary}
                onChange={(e) => setSalary(Number(e.target.value))}
                className="tabular-nums font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="calc-custom-div">
                Divisor menor opcional (ex.: 180)
              </Label>
              <Input
                id="calc-custom-div"
                type="number"
                min={1}
                max={220}
                value={customDivisorText}
                onChange={(e) => setCustomDivisorText(e.target.value)}
                placeholder="Deixe vazio para usar 220/210/200"
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs uppercase tracking-wider text-inovare-slate">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Período / Regra
                  </th>
                  <th className="px-4 py-2.5 text-center font-semibold">
                    Divisor mensal
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Valor da hora normal
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Hora extra ({extraHourPct}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hourly.rows.map((row) => {
                  const heVal = row.hourlyRate * (1 + extraHourPct / 100);
                  return (
                    <tr key={row.period} className="hover:bg-muted/25">
                      <td className="px-4 py-3 font-semibold text-inovare-deep">
                        {row.period}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="navySoft" className="tabular-nums">
                          ÷ {row.divisor}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-primary">
                        {formatBRL(row.hourlyRate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#b85a00]">
                        {formatBRL(heVal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Seções 2 e 3 lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Seção 2: Hora extra */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 text-[#b85a00]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>2. Hora extra + reflexo DSR</CardTitle>
                <CardDescription>
                  Cálculo com percentual configurável e reflexo DSR de 1/6.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="calc-he-pct">Adicional (%)</Label>
                <Input
                  id="calc-he-pct"
                  type="number"
                  min={0}
                  max={200}
                  value={extraHourPct}
                  onChange={(e) => setExtraHourPct(Number(e.target.value))}
                  className="tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="calc-he-hours">Qtd. horas</Label>
                <Input
                  id="calc-he-hours"
                  type="number"
                  min={0}
                  step="0.5"
                  value={overtimeHours}
                  onChange={(e) => setOvertimeHours(Number(e.target.value))}
                  className="tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="calc-he-div">Divisor</Label>
                <NativeSelect
                  id="calc-he-div"
                  value={overtimeDivisor}
                  onChange={(e) => setOvertimeDivisor(Number(e.target.value))}
                  className="tabular-nums"
                >
                  <option value={220}>220 (44h)</option>
                  <option value={210}>210 (42h)</option>
                  <option value={200}>200 (40h)</option>
                  <option value={180}>180 (36h)</option>
                </NativeSelect>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Hora normal</span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(overtime.hourlyRate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Hora extra ({extraHourPct}%)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(overtime.extraHourlyRate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Subtotal ({overtimeHours}h)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(overtime.extraHoursTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Reflexo DSR (1/6)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(overtime.dsrReflex)}
                </span>
              </div>
              <div className="border-t border-border pt-2.5 flex justify-between items-baseline">
                <span className="font-heading font-bold text-inovare-deep">
                  Total estimado
                </span>
                <span className="font-heading text-2xl font-extrabold tabular-nums text-[#b85a00]">
                  {formatBRL(overtime.total)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Seção 3: Adicional noturno */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                <Moon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>3. Adicional noturno</CardTitle>
                <CardDescription>
                  Inclui hora reduzida (52m30s) no urbano e reflexo DSR de 1/6.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="calc-night-mode">Modalidade</Label>
                <NativeSelect
                  id="calc-night-mode"
                  value={nightMode}
                  onChange={(e) => setNightMode(e.target.value as NightMode)}
                >
                  <option value="URBANO">Urbano (22h–05h · 52m30s)</option>
                  <option value="RURAL_LAVOURA">
                    Rural lavoura (21h–05h · 60m)
                  </option>
                  <option value="RURAL_PECUARIA">
                    Rural pecuária (20h–04h · 60m)
                  </option>
                </NativeSelect>
              </div>

              <div className="space-y-1">
                <Label htmlFor="calc-night-div">Divisor</Label>
                <NativeSelect
                  id="calc-night-div"
                  value={nightDivisor}
                  onChange={(e) => setNightDivisor(Number(e.target.value))}
                  className="tabular-nums"
                >
                  <option value={220}>220 (44h)</option>
                  <option value={210}>210 (42h)</option>
                  <option value={200}>200 (40h)</option>
                  <option value={180}>180 (36h)</option>
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="calc-night-pct">Adicional (%)</Label>
                <Input
                  id="calc-night-pct"
                  type="number"
                  min={0}
                  max={100}
                  value={nightExtraPct}
                  onChange={(e) => setNightExtraPct(Number(e.target.value))}
                  className="tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="calc-night-hours">Horas relógio</Label>
                <Input
                  id="calc-night-hours"
                  type="number"
                  min={0}
                  step="0.5"
                  value={nightHours}
                  onChange={(e) => setNightHours(Number(e.target.value))}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Horas noturnas computadas
                </span>
                <span className="font-semibold tabular-nums">
                  {night.reducedHours.toFixed(2)}h
                  {nightMode === "URBANO" && (
                    <span className="text-xs text-muted-foreground ml-1">
                      (relógio: {night.clockHours.toFixed(1)}h)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Adicional por hora ({nightExtraPct}%)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(night.nightBonusPerHour)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Subtotal adicional
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(night.nightTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Reflexo DSR (1/6)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(night.dsrReflex)}
                </span>
              </div>
              <div className="border-t border-border pt-2.5 flex justify-between items-baseline">
                <span className="font-heading font-bold text-inovare-deep">
                  Total estimado
                </span>
                <span className="font-heading text-2xl font-extrabold tabular-nums text-violet-700">
                  {formatBRL(night.total)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
