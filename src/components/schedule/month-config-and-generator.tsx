"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Wand2,
  Copy,
  SlidersHorizontal,
  Loader2,
  Calendar,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  formatYearMonthLabel,
  getNextYearMonth,
  getPrevYearMonth,
} from "@/lib/utils";
import type {
  ActivityType,
  GeneratorTarget,
  MonthConfigDTO,
  OperatingDaysMode,
  RuleMode,
} from "@/types/domain";

interface MonthConfigAndGeneratorProps {
  yearMonth: string;
  onChangeYearMonth: (ym: string) => void;
  monthConfig: MonthConfigDTO;
  onUpdateMonthConfig: (patch: Partial<MonthConfigDTO>) => Promise<void>;
  activityType: ActivityType;
  onChangeActivityType: (activity: ActivityType) => Promise<void>;
  onGenerateProposal: (
    operatingDays: OperatingDaysMode,
    target: GeneratorTarget
  ) => Promise<void>;
  onCopyPrevMonth: () => Promise<void>;
  activeRuleLabel: string;
}

export function MonthConfigAndGenerator({
  yearMonth,
  onChangeYearMonth,
  monthConfig,
  onUpdateMonthConfig,
  activityType,
  onChangeActivityType,
  onGenerateProposal,
  onCopyPrevMonth,
  activeRuleLabel,
}: MonthConfigAndGeneratorProps) {
  const [operatingDays, setOperatingDays] =
    useState<OperatingDaysMode>("TODOS_DIAS");
  const [target, setTarget] = useState<GeneratorTarget>("EMPTY_ONLY");
  const [generating, setGenerating] = useState(false);
  const [copying, setCopying] = useState(false);

  async function handleGenerate() {
    setGenerating(true);
    try {
      await onGenerateProposal(operatingDays, target);
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    setCopying(true);
    try {
      await onCopyPrevMonth();
    } finally {
      setCopying(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 print:hidden">
      {/* Configurações do mês */}
      <Card className="xl:col-span-7">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4.5 w-4.5 text-primary" />
              <h3 className="font-heading text-base font-bold text-inovare-deep">
                Parâmetros do mês
              </h3>
            </div>
            <Badge variant="navySoft">{activeRuleLabel}</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            {/* Navegador de mês */}
            <div className="sm:col-span-2 space-y-1 min-w-0">
              <Label htmlFor="month-picker">Mês de referência</Label>
              <div className="flex items-center gap-1.5 min-w-0">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  className="h-9 w-9 shrink-0"
                  onClick={() => onChangeYearMonth(getPrevYearMonth(yearMonth))}
                  title="Mês anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="relative flex-1 min-w-0">
                  <input
                    id="month-picker"
                    type="month"
                    value={yearMonth}
                    onChange={(e) => {
                      if (e.target.value) onChangeYearMonth(e.target.value);
                    }}
                    className="flex h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm font-semibold text-inovare-deep tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  className="h-9 w-9 shrink-0"
                  onClick={() => onChangeYearMonth(getNextYearMonth(yearMonth))}
                  title="Próximo mês"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatYearMonthLabel(yearMonth)}
              </p>
            </div>

            <div className="space-y-1 min-w-0">
              <Label htmlFor="rule-mode">Regra aplicada</Label>
              <NativeSelect
                id="rule-mode"
                value={monthConfig.ruleMode}
                onChange={(e) =>
                  onUpdateMonthConfig({ ruleMode: e.target.value as RuleMode })
                }
                className="h-9"
              >
                <option value="AUTO">Automática pela data</option>
                <option value="PRE_2026">44h semanais (até 15/12/2026)</option>
                <option value="TRANSITION_42">
                  42h semanais (16/12/2026)
                </option>
                <option value="FINAL_40">40h semanais (16/12/2027)</option>
              </NativeSelect>
            </div>

            <div className="space-y-1 min-w-0">
              <Label htmlFor="activity-type">Atividade</Label>
              <NativeSelect
                id="activity-type"
                value={activityType}
                onChange={(e) =>
                  onChangeActivityType(e.target.value as ActivityType)
                }
                className="h-9"
              >
                <option value="GERAL">Geral (Serviços/Indústria)</option>
                <option value="COMERCIO">Comércio (Lei 10.101)</option>
              </NativeSelect>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-inovare-deep hover:bg-muted transition-colors">
              <Checkbox
                checked={monthConfig.allow8h24}
                onCheckedChange={(checked) =>
                  onUpdateMonthConfig({ allow8h24: checked === true })
                }
              />
              Permitir até 8h24/dia (5×2)
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-inovare-deep hover:bg-muted transition-colors">
              <Checkbox
                checked={monthConfig.hasCompensationAgreement}
                onCheckedChange={(checked) =>
                  onUpdateMonthConfig({
                    hasCompensationAgreement: checked === true,
                  })
                }
              />
              Acordo de compensação ativo
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-inovare-deep hover:bg-muted transition-colors">
              <Checkbox
                checked={monthConfig.allowSpreadRest}
                onCheckedChange={(checked) =>
                  onUpdateMonthConfig({ allowSpreadRest: checked === true })
                }
              />
              Espalhar folgas (evitar sobrecarga)
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Gerador automático de proposta */}
      <Card className="xl:col-span-5 border-primary/20 bg-gradient-to-br from-white to-[#F4F8FD]">
        <CardContent className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/15 text-[#b85a00]">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-base font-bold text-inovare-deep leading-tight">
                Gerar proposta de escala
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Preenche automaticamente respeitando feriados, folgas e CLT 386.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="gen-days">Funcionamento</Label>
              <NativeSelect
                id="gen-days"
                value={operatingDays}
                onChange={(e) =>
                  setOperatingDays(e.target.value as OperatingDaysMode)
                }
                className="h-9 bg-white"
              >
                <option value="SEG_SEX">Segunda a sexta</option>
                <option value="SEG_SAB">Segunda a sábado</option>
                <option value="TODOS_DIAS">Seg–Dom (Todos)</option>
              </NativeSelect>
            </div>

            <div className="space-y-1">
              <Label htmlFor="gen-target">Para quem</Label>
              <NativeSelect
                id="gen-target"
                value={target}
                onChange={(e) => setTarget(e.target.value as GeneratorTarget)}
                className="h-9 bg-white"
              >
                <option value="EMPTY_ONLY">Só dias vazios</option>
                <option value="ALL">Substituir o mês inteiro</option>
              </NativeSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleGenerate}
              disabled={generating}
              className="flex-1 min-w-[150px]"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  Gerar proposta
                </>
              )}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleCopy}
              disabled={copying}
              className="bg-white"
            >
              {copying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              Copiar mês anterior
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
