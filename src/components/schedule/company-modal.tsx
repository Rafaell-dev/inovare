"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { processLogoFile } from "@/lib/logo-upload";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import type { ActivityType, CompanyDTO } from "@/types/domain";

export interface CompanyFormValues {
  name: string;
  cnpj: string;
  address: string;
  cityState: string;
  representativeName: string;
  representativeRole: string;
  activityType: ActivityType;
  logoDataUrl: string | null;
}

interface CompanyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialCompany?: CompanyDTO | null;
  onSubmit: (values: CompanyFormValues) => Promise<void>;
}

const EMPTY_VALUES: CompanyFormValues = {
  name: "",
  cnpj: "",
  address: "",
  cityState: "Garanhuns/PE",
  representativeName: "",
  representativeRole: "Sócio-Administrador",
  activityType: "GERAL",
  logoDataUrl: null,
};

function formatCNPJ(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8)
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12)
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export function CompanyModal({
  open,
  onOpenChange,
  mode,
  initialCompany,
  onSubmit,
}: CompanyModalProps) {
  const [values, setValues] = useState<CompanyFormValues>(EMPTY_VALUES);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (mode === "edit" && initialCompany) {
        setValues({
          name: initialCompany.name,
          cnpj: initialCompany.cnpj,
          address: initialCompany.address,
          cityState: initialCompany.cityState || "Garanhuns/PE",
          representativeName: initialCompany.representativeName,
          representativeRole: initialCompany.representativeRole,
          activityType: initialCompany.activityType,
          logoDataUrl: initialCompany.logoDataUrl ?? null,
        });
      } else {
        setValues(EMPTY_VALUES);
      }
    }
  }, [open, mode, initialCompany]);

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await processLogoFile(file);
      setValues((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      toast.success("Logomarca carregada! Clique em salvar para aplicar.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao processar logomarca."
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!values.name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        cnpj: values.cnpj.trim(),
        address: values.address.trim(),
        cityState: values.cityState.trim() || "Garanhuns/PE",
        representativeName: values.representativeName.trim(),
        representativeRole: values.representativeRole.trim(),
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>
                {mode === "create" ? "Nova empresa" : "Editar dados da empresa"}
              </DialogTitle>
              <DialogDescription>
                Estes dados aparecem nas impressões de escala e nos documentos
                DOCX gerados.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="company-name">Razão social / Nome *</Label>
              <Input
                id="company-name"
                value={values.name}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Ex.: Padaria Modelo Ltda"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-cnpj">CNPJ</Label>
              <Input
                id="company-cnpj"
                value={values.cnpj}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    cnpj: formatCNPJ(e.target.value),
                  }))
                }
                placeholder="00.000.000/0000-00"
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="company-address">Endereço completo</Label>
              <Input
                id="company-address"
                value={values.address}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, address: e.target.value }))
                }
                placeholder="Rua, número, bairro"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-city">Cidade / UF</Label>
              <Input
                id="company-city"
                value={values.cityState}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, cityState: e.target.value }))
                }
                placeholder="Garanhuns/PE"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="company-rep-name">Representante legal</Label>
              <Input
                id="company-rep-name"
                value={values.representativeName}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    representativeName: e.target.value,
                  }))
                }
                placeholder="Nome de quem assina os documentos"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-rep-role">Cargo do representante</Label>
              <Input
                id="company-rep-role"
                value={values.representativeRole}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    representativeRole: e.target.value,
                  }))
                }
                placeholder="Ex.: Sócio-Administrador"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="company-activity">Atividade principal</Label>
            <NativeSelect
              id="company-activity"
              value={values.activityType}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  activityType: e.target.value as ActivityType,
                }))
              }
            >
              <option value="GERAL">
                Atividade Geral (Indústria, Serviços, Escritório)
              </option>
              <option value="COMERCIO">
                Comércio (Lei 10.101/2000 — domingo a cada 3 semanas)
              </option>
            </NativeSelect>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
            <Label>Logomarca para documentos e impressões (opcional)</Label>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex h-12 w-28 shrink-0 items-center justify-center rounded-md border border-border bg-white p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={values.logoDataUrl || "/images/logo-inovare-dark.svg"}
                  alt="Preview da logomarca"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingLogo}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  {values.logoDataUrl ? "Trocar logomarca" : "Enviar logomarca"}
                </Button>
                {values.logoDataUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setValues((prev) => ({ ...prev, logoDataUrl: null }))
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3.5 w-3.5" />
                    Usar padrão Inovare
                  </Button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoChange}
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              PNG, JPG, WebP ou SVG (até 500 KB). Se vazio, usa a logo da Inovare.
            </p>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !values.name.trim()}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : mode === "create" ? (
                "Criar empresa"
              ) : (
                "Salvar alterações"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
