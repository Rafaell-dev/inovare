import fs from "node:fs";
import path from "node:path";
import { EmployeeRegime, ActivityType, RuleMode } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  computePasswordExpiry,
  generateRandomPassword,
} from "../src/lib/password-policy";
import { createPrismaClient } from "../src/lib/prisma";

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvFile();
  const prisma = createPrismaClient();

  try {
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@inovaregaranhuns.com.br").toLowerCase();
  const envPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const generatedRandom = !envPassword;
  const password = envPassword || generateRandomPassword(16);
  const name = process.env.SEED_ADMIN_NAME || "Administrador Inovare";

  const now = new Date();
  const passwordHash = await bcrypt.hash(password, 12);

  const existingUser = await prisma.user.findUnique({ where: { email } });
  const user =
    existingUser ??
    (await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        mustChangePassword: generatedRandom,
        passwordChangedAt: now,
        passwordExpiresAt: computePasswordExpiry(now),
      },
    }));

  if (!existingUser && generatedRandom) {
    console.log("====================================================");
    console.log(`ADMIN CRIADO: ${email}`);
    console.log(`PRIMEIRA SENHA ALEATÓRIA: ${password}`);
    console.log("Troca obrigatória exigida no primeiro login.");
    console.log("====================================================");
  }

  const existingCompany = await prisma.company.findFirst({
    where: { userId: user.id },
  });

  if (!existingCompany) {
    const company = await prisma.company.create({
      data: {
        userId: user.id,
        name: "Loja Exemplo Ltda",
        cnpj: "12.345.678/0001-99",
        address: "R. Gen. Manoel Rabêlo, 66 - A, Heliópolis",
        cityState: "Garanhuns/PE",
        representativeName: "Diana Silva",
        representativeRole: "Sócia-Administradora",
        activityType: ActivityType.COMERCIO,
        extraHourPct: 50,
        nightExtraPct: 20,
      },
    });

    const shiftM = await prisma.shift.create({
      data: {
        companyId: company.id,
        code: "M",
        name: "Comercial",
        startTime: "08:00",
        endTime: "17:00",
        breakMinutes: 60,
      },
    });

    const shiftT = await prisma.shift.create({
      data: {
        companyId: company.id,
        code: "T",
        name: "Tarde",
        startTime: "13:00",
        endTime: "21:24",
        breakMinutes: 60,
      },
    });

    await prisma.shift.create({
      data: {
        companyId: company.id,
        code: "N",
        name: "Noite",
        startTime: "22:00",
        endTime: "05:00",
        breakMinutes: 60,
      },
    });

    const shiftP = await prisma.shift.create({
      data: {
        companyId: company.id,
        code: "P",
        name: "Plantão 12h",
        startTime: "07:00",
        endTime: "19:00",
        breakMinutes: 60,
      },
    });

    await prisma.employee.createMany({
      data: [
        {
          companyId: company.id,
          name: "Ana Souza",
          cpf: "111.222.333-44",
          role: "Vendedora",
          admissionDate: "2024-03-01",
          salary: 2400,
          defaultShiftId: shiftM.id,
          isWoman: true,
          regime: EmployeeRegime.COMUM,
        },
        {
          companyId: company.id,
          name: "Bruno Lima",
          cpf: "222.333.444-55",
          role: "Caixa",
          admissionDate: "2023-08-15",
          salary: 2100,
          defaultShiftId: shiftT.id,
          isWoman: false,
          regime: EmployeeRegime.COMUM,
        },
        {
          companyId: company.id,
          name: "Carla Dias",
          cpf: "333.444.555-66",
          role: "Vigilante",
          admissionDate: "2025-01-10",
          salary: 2800,
          defaultShiftId: shiftP.id,
          isWoman: true,
          regime: EmployeeRegime.ESCALA_12X36,
        },
      ],
    });

    await prisma.monthConfig.create({
      data: {
        companyId: company.id,
        yearMonth: "2027-01",
        ruleMode: RuleMode.AUTO,
        allow8h24: false,
        hasCompensationAgreement: false,
        allowSpreadRest: false,
      },
    });
  }

    console.log(`Seed concluído com sucesso para ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
