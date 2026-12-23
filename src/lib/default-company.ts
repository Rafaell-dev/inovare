import type { Prisma } from "@prisma/client";

/** Empresa inicial com turnos padrão criada para cada novo assinante. */
export const DEFAULT_COMPANY_CREATE: Prisma.CompanyCreateWithoutUserInput = {
  name: "Minha Empresa",
  cityState: "Garanhuns/PE",
  activityType: "GERAL",
  extraHourPct: 50,
  nightExtraPct: 20,
  shifts: {
    create: [
      { code: "M", name: "Comercial", startTime: "08:00", endTime: "17:00", breakMinutes: 60 },
      { code: "T", name: "Tarde", startTime: "13:00", endTime: "21:24", breakMinutes: 60 },
      { code: "N", name: "Noite", startTime: "22:00", endTime: "05:00", breakMinutes: 60 },
      { code: "P", name: "Plantão 12h", startTime: "07:00", endTime: "19:00", breakMinutes: 60 },
    ],
  },
};
