import { z } from "zod";

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const yearMonthSchema = z.string().regex(/^\d{4}-\d{2}$/);
const hhmmSchema = z.string().regex(/^\d{2}:\d{2}$/);

/**
 * Aceita apenas PNG ou JPEG em base64 (<= ~600 KB) ou null.
 * Rejeita SVG/HTML no servidor para prevenir Stored XSS.
 */
export const logoDataUrlSchema = z
  .string()
  .max(800_000, "Logomarca muito grande (máximo 500 KB).")
  .regex(
    /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/,
    "Formato de imagem inválido. Use PNG ou JPEG."
  )
  .nullable()
  .optional();

export const companyBackupSchema = z
  .object({
    version: z.number().int().positive().max(10),
    exportedAt: z.string().max(64),
    company: z
      .object({
        name: z.string().trim().min(1).max(200),
        cnpj: z.string().max(30).default(""),
        address: z.string().max(300).default(""),
        cityState: z.string().max(120).default("Garanhuns/PE"),
        representativeName: z.string().max(150).default(""),
        representativeRole: z.string().max(120).default(""),
        activityType: z.enum(["GERAL", "COMERCIO"]).default("GERAL"),
        extraHourPct: z.number().finite().min(0).max(300).default(50),
        nightExtraPct: z.number().finite().min(0).max(200).default(20),
        nightMode: z
          .enum(["URBANO", "RURAL_LAVOURA", "RURAL_PECUARIA"])
          .default("URBANO"),
        logoDataUrl: logoDataUrlSchema,
      })
      .strict(),
    shifts: z
      .array(
        z
          .object({
            legacyKey: z.string().min(1).max(128),
            code: z.string().trim().min(1).max(6),
            name: z.string().trim().min(1).max(100),
            startTime: hhmmSchema,
            endTime: hhmmSchema,
            breakMinutes: z.number().int().min(0).max(480),
          })
          .strict()
      )
      .max(100),
    employees: z
      .array(
        z
          .object({
            legacyKey: z.string().min(1).max(128),
            name: z.string().trim().min(1).max(160),
            cpf: z.string().max(20).default(""),
            role: z.string().max(120).default(""),
            admissionDate: z
              .string()
              .regex(/^(\d{4}-\d{2}-\d{2})?$/)
              .default(""),
            salary: z.number().finite().min(0).max(1_000_000).default(0),
            customWeeklyHours: z
              .number()
              .finite()
              .positive()
              .max(44)
              .nullable(),
            defaultShiftLegacyKey: z.string().max(128).nullable(),
            isWoman: z.boolean().default(false),
            regime: z
              .enum([
                "COMUM",
                "ESCALA_12X36",
                "TELEMARKETING",
                "JORNADA_ESPECIAL",
                "FORA_DA_BASE",
              ])
              .default("COMUM"),
          })
          .strict()
      )
      .max(500),
    monthConfigs: z
      .array(
        z
          .object({
            yearMonth: yearMonthSchema,
            ruleMode: z
              .enum(["AUTO", "PRE_2026", "TRANSITION_42", "FINAL_40"])
              .default("AUTO"),
            allow8h24: z.boolean().default(false),
            hasCompensationAgreement: z.boolean().default(false),
            allowSpreadRest: z.boolean().default(false),
            customHolidays: z.array(isoDateSchema).max(50).default([]),
            removedHolidays: z.array(isoDateSchema).max(50).default([]),
          })
          .strict()
      )
      .max(120),
    entries: z
      .array(
        z
          .object({
            employeeLegacyKey: z.string().min(1).max(128),
            date: isoDateSchema,
            type: z.enum(["WORK", "OFF", "HOLIDAY_OFF", "VACATION", "LEAVE"]),
            shiftLegacyKey: z.string().max(128).nullable(),
            customStart: hhmmSchema.nullable(),
            customEnd: hhmmSchema.nullable(),
            customBreak: z.number().int().min(0).max(480).nullable(),
          })
          .strict()
      )
      .max(25_000),
  })
  .strict();
