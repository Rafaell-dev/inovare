"use client";

import { useRef } from "react";
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  Eraser,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { CompanyDTO } from "@/types/domain";

interface CompanyBarProps {
  companies: CompanyDTO[];
  activeCompany: CompanyDTO;
  onSelectCompany: (companyId: string) => void;
  onNewCompany: () => void;
  onEditCompany: () => void;
  onDeleteCompany: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onClearMonth: () => void;
  canDeleteCompany: boolean;
}

export function CompanyBar({
  companies,
  activeCompany,
  onSelectCompany,
  onNewCompany,
  onEditCompany,
  onDeleteCompany,
  onExportBackup,
  onImportBackup,
  onClearMonth,
  canDeleteCompany,
}: CompanyBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    e.target.value = "";
  }

  return (
    <div className="rounded-xl border border-border bg-white p-3.5 shadow-sm print:hidden">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Seletor de empresa */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-primary">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-[200px] sm:min-w-[260px]">
              <NativeSelect
                aria-label="Selecionar empresa"
                value={activeCompany.id}
                onChange={(e) => onSelectCompany(e.target.value)}
                className="h-9 font-semibold text-inovare-deep"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <Badge
            variant={
              activeCompany.activityType === "COMERCIO"
                ? "orangeSoft"
                : "navySoft"
            }
          >
            {activeCompany.activityType === "COMERCIO"
              ? "Comércio (Lei 10.101)"
              : "Atividade Geral"}
          </Badge>

          {activeCompany.cnpj && (
            <span className="hidden sm:inline-block text-xs text-muted-foreground tabular-nums">
              CNPJ {activeCompany.cnpj}
            </span>
          )}
        </div>

        {/* Ações */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="default" onClick={onNewCompany}>
            <Plus className="h-3.5 w-3.5" />
            Nova empresa
          </Button>
          <Button size="sm" variant="outline" onClick={onEditCompany}>
            <Pencil className="h-3.5 w-3.5" />
            Editar dados
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onDeleteCompany}
            disabled={!canDeleteCompany}
            className="text-destructive hover:bg-red-50 hover:text-destructive border-red-200 disabled:border-border disabled:text-muted-foreground"
            title={
              canDeleteCompany
                ? "Excluir empresa atual"
                : "Mantenha ao menos uma empresa cadastrada"
            }
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Excluir</span>
          </Button>

          <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

          <Button
            size="sm"
            variant="outline"
            onClick={onExportBackup}
            title="Baixar cópia de segurança em JSON"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Exportar JSON</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            title="Restaurar cópia de segurança em JSON"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Importar JSON</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />

          <Button
            size="sm"
            variant="orangeOutline"
            onClick={onClearMonth}
            title="Apagar todas as marcações deste mês"
          >
            <Eraser className="h-3.5 w-3.5" />
            Limpar mês
          </Button>
        </div>
      </div>
    </div>
  );
}
