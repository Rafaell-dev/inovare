import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildDocxBuffer } from "@/core/documents/docx-builder";
import { buildRenderedDocument } from "@/core/documents/templates";
import { logoDataUrlSchema } from "@/lib/backup-schema";
import type {
  CompanyDTO,
  DocumentGeneratePayload,
  EmployeeDTO,
  MonthConfigDTO,
  ShiftDTO,
} from "@/types/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const scheduleRowSchema = z.object({
  daysLabel: z.string().max(120),
  startTime: z.string().max(20),
  breakRange: z.string().max(60),
  endTime: z.string().max(20),
  dailyHoursLabel: z.string().max(40),
});

const generatePayloadSchema = z.object({
  template: z.enum(["ADITIVO", "COMPENSACAO", "COMUNICADO", "TERMO_CIENCIA"]),
  companyId: z.string().min(1),
  employeeId: z.string().nullable().optional(),
  cityState: z.string().max(120).optional(),
  issueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  referenceMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  optRevezamento: z.boolean().default(false),
  optMulher: z.boolean().default(false),
  opt8h24: z.boolean().default(false),
  opt8h24Basis: z.enum(["STF", "COLETIVA"]).default("STF"),
  collectiveAgreementNumber: z.string().max(120).optional(),
  collectiveAgreementDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/)
    .optional(),
  opt12x36: z.boolean().default(false),
  scheduleRows: z.array(scheduleRowSchema).max(14).optional(),
  weeklyHours: z.number().positive().max(60).optional(),
  divisor: z.number().positive().max(300).optional(),
  compensationNoticeHours: z.number().int().min(1).max(720).optional(),
  compensationNoticeMethod: z.string().max(120).optional(),
  overtimePct: z.number().min(0).max(300).optional(),
  agreementTerm: z.string().max(120).optional(),
  terminationNoticeDays: z.number().int().min(1).max(180).optional(),
  hrDepartment: z.string().max(120).optional(),
  hrContact: z.string().max(200).optional(),
  deliveryDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/)
    .optional(),
  useCustomLogo: z.boolean().optional(),
  customLogoDataUrl: logoDataUrlSchema,
});

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Não autenticado. Faça login para gerar documentos." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Corpo da requisição inválido." },
        { status: 400 }
      );
    }

    const parsed = generatePayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dados inválidos para geração do documento.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const companyRecord = await prisma.company.findFirst({
      where: {
        id: data.companyId,
        userId: session.user.id,
      },
    });

    if (!companyRecord) {
      return NextResponse.json(
        { error: "Empresa não encontrada ou sem permissão de acesso." },
        { status: 404 }
      );
    }

    const company: CompanyDTO = {
      id: companyRecord.id,
      userId: companyRecord.userId,
      name: companyRecord.name,
      cnpj: companyRecord.cnpj,
      address: companyRecord.address,
      cityState: companyRecord.cityState,
      representativeName: companyRecord.representativeName,
      representativeRole: companyRecord.representativeRole,
      activityType: companyRecord.activityType,
      extraHourPct: companyRecord.extraHourPct,
      nightExtraPct: companyRecord.nightExtraPct,
      nightMode: companyRecord.nightMode,
      logoDataUrl: companyRecord.logoDataUrl ?? null,
    };

    let employee: EmployeeDTO | null = null;
    let shift: ShiftDTO | null = null;

    if (data.employeeId) {
      const empRecord = await prisma.employee.findFirst({
        where: {
          id: data.employeeId,
          companyId: companyRecord.id,
        },
        include: {
          defaultShift: true,
        },
      });

      if (!empRecord) {
        return NextResponse.json(
          { error: "Colaborador não encontrado para esta empresa." },
          { status: 404 }
        );
      }

      employee = {
        id: empRecord.id,
        companyId: empRecord.companyId,
        name: empRecord.name,
        cpf: empRecord.cpf,
        role: empRecord.role,
        admissionDate: empRecord.admissionDate,
        salary: empRecord.salary,
        customWeeklyHours: empRecord.customWeeklyHours,
        defaultShiftId: empRecord.defaultShiftId,
        isWoman: empRecord.isWoman,
        regime: empRecord.regime,
      };

      if (empRecord.defaultShift) {
        shift = {
          id: empRecord.defaultShift.id,
          companyId: empRecord.defaultShift.companyId,
          code: empRecord.defaultShift.code,
          name: empRecord.defaultShift.name,
          startTime: empRecord.defaultShift.startTime,
          endTime: empRecord.defaultShift.endTime,
          breakMinutes: empRecord.defaultShift.breakMinutes,
        };
      }
    }

    const targetYearMonth =
      data.referenceMonth ||
      (data.issueDate ? data.issueDate.slice(0, 7) : getCurrentYearMonth());

    const configRecord = await prisma.monthConfig.findUnique({
      where: {
        companyId_yearMonth: {
          companyId: companyRecord.id,
          yearMonth: targetYearMonth,
        },
      },
    });

    const monthConfig: MonthConfigDTO = configRecord
      ? {
          id: configRecord.id,
          companyId: configRecord.companyId,
          yearMonth: configRecord.yearMonth,
          ruleMode: configRecord.ruleMode,
          allow8h24: configRecord.allow8h24,
          hasCompensationAgreement: configRecord.hasCompensationAgreement,
          allowSpreadRest: configRecord.allowSpreadRest,
          customHolidays: configRecord.customHolidays,
          removedHolidays: configRecord.removedHolidays,
        }
      : {
          companyId: companyRecord.id,
          yearMonth: targetYearMonth,
          ruleMode: "AUTO",
          allow8h24: data.opt8h24,
          hasCompensationAgreement: false,
          allowSpreadRest: false,
          customHolidays: [],
          removedHolidays: [],
        };

    const payload: DocumentGeneratePayload = {
      ...data,
      employeeId: data.employeeId ?? null,
    };

    const rendered = buildRenderedDocument({
      template: payload.template,
      company,
      employee,
      shift,
      payload,
      monthConfig,
    });

    const resolvedLogoDataUrl =
      data.useCustomLogo === false
        ? null
        : data.customLogoDataUrl !== undefined
          ? data.customLogoDataUrl
          : company.logoDataUrl;

    const docxBuffer = await buildDocxBuffer(rendered, {
      logoDataUrl: resolvedLogoDataUrl,
      companyName: company.name,
    });
    const safeFileName = `${rendered.fileNameSlug || "documento-inovare"}.docx`.replace(
      /[^a-zA-Z0-9._-]/g,
      "-"
    );

    return new NextResponse(new Uint8Array(docxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "[POST /api/documents/generate] Erro:",
      error instanceof Error ? error.message : "Erro interno"
    );
    return NextResponse.json(
      { error: "Erro interno ao gerar o arquivo .docx." },
      { status: 500 }
    );
  }
}
