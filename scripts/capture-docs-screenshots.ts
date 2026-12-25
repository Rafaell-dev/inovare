import { chromium } from "@playwright/test";
import {
  ActivityType,
  EmployeeRegime,
  RuleMode,
} from "@prisma/client";
import { createPrismaClient } from "../src/lib/prisma";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { generateMonthProposal } from "../src/core/labor-rules";
import type {
  CompanyDTO,
  EmployeeDTO,
  MonthConfigDTO,
  ShiftDTO,
} from "../src/types/domain";

const BASE_URL = process.env.DOCS_BASE_URL || "http://localhost:3000";
const OUT_DIR = path.resolve("docs/assets/screenshots");
const DEMO_COMPANY_NAME = "Comércio Modelo Ltda";
const DEMO_YEAR_MONTH = "2027-01";

function loadEnvValue(key: string, fallback: string): string {
  try {
    const content = fs.readFileSync(path.resolve(".env"), "utf-8");
    for (const line of content.split(/\r?\n/)) {
      const m = line.match(new RegExp(`^${key}=["']?([^"'\\r\\n]+)["']?`));
      if (m?.[1]) return m[1].trim();
    }
  } catch {
    // ignore missing .env
  }
  return fallback;
}

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf-8");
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

loadEnvFile();

const ADMIN_EMAIL = loadEnvValue(
  "SEED_ADMIN_EMAIL",
  "admin@inovaregaranhuns.com.br"
).toLowerCase();
const ADMIN_PASSWORD = loadEnvValue("SEED_ADMIN_PASSWORD", "Inovare@2026");

const prisma = createPrismaClient();

async function ensureDemoCompany() {
  const user = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
  if (!user) {
    throw new Error(
      `Usuário admin (${ADMIN_EMAIL}) não encontrado. Execute "npm run db:seed" antes.`
    );
  }

  // Recria a empresa fictícia do manual para garantir capturas sempre limpas e reproduzíveis
  const existing = await prisma.company.findFirst({
    where: { userId: user.id, name: DEMO_COMPANY_NAME },
  });
  if (existing) {
    await prisma.company.delete({ where: { id: existing.id } });
  }

  const company = await prisma.company.create({
    data: {
      userId: user.id,
      name: DEMO_COMPANY_NAME,
      cnpj: "45.678.912/0001-34",
      address: "Av. Santo Antônio, 240, Centro",
      cityState: "Garanhuns/PE",
      representativeName: "Carlos Mendes",
      representativeRole: "Sócio-Administrador",
      activityType: ActivityType.COMERCIO,
      extraHourPct: 50,
      nightExtraPct: 20,
    },
  });

  const [shiftM, shiftT, shiftN, shiftP] = await Promise.all([
    prisma.shift.create({
      data: {
        companyId: company.id,
        code: "M",
        name: "Comercial",
        startTime: "08:00",
        endTime: "17:00",
        breakMinutes: 60,
      },
    }),
    prisma.shift.create({
      data: {
        companyId: company.id,
        code: "T",
        name: "Tarde",
        startTime: "13:00",
        endTime: "21:24",
        breakMinutes: 60,
      },
    }),
    prisma.shift.create({
      data: {
        companyId: company.id,
        code: "N",
        name: "Noite",
        startTime: "22:00",
        endTime: "05:00",
        breakMinutes: 60,
      },
    }),
    prisma.shift.create({
      data: {
        companyId: company.id,
        code: "P",
        name: "Plantão 12h",
        startTime: "07:00",
        endTime: "19:00",
        breakMinutes: 60,
      },
    }),
  ]);

  const [mariana, rafael, juliana, lucas] = await Promise.all([
    prisma.employee.create({
      data: {
        companyId: company.id,
        name: "Mariana Costa",
        cpf: "123.456.789-01",
        role: "Vendedora",
        admissionDate: "2024-03-01",
        salary: 2400,
        defaultShiftId: shiftM.id,
        isWoman: true,
        regime: EmployeeRegime.COMUM,
      },
    }),
    prisma.employee.create({
      data: {
        companyId: company.id,
        name: "Rafael Almeida",
        cpf: "234.567.890-12",
        role: "Operador de Caixa",
        admissionDate: "2023-08-15",
        salary: 2150,
        defaultShiftId: shiftT.id,
        isWoman: false,
        regime: EmployeeRegime.COMUM,
      },
    }),
    prisma.employee.create({
      data: {
        companyId: company.id,
        name: "Juliana Rocha",
        cpf: "345.678.901-23",
        role: "Vigilante",
        admissionDate: "2025-01-10",
        salary: 2850,
        defaultShiftId: shiftP.id,
        isWoman: true,
        regime: EmployeeRegime.ESCALA_12X36,
      },
    }),
    prisma.employee.create({
      data: {
        companyId: company.id,
        name: "Lucas Pereira",
        cpf: "456.789.012-34",
        role: "Atendente SAC",
        admissionDate: "2024-09-02",
        salary: 1980,
        customWeeklyHours: 36,
        defaultShiftId: shiftT.id,
        isWoman: false,
        regime: EmployeeRegime.TELEMARKETING,
      },
    }),
  ]);

  const monthConfig = await prisma.monthConfig.create({
    data: {
      companyId: company.id,
      yearMonth: DEMO_YEAR_MONTH,
      ruleMode: RuleMode.AUTO,
      allow8h24: false,
      hasCompensationAgreement: false,
      allowSpreadRest: false,
    },
  });

  const companyDTO: CompanyDTO = {
    id: company.id,
    userId: company.userId,
    name: company.name,
    cnpj: company.cnpj,
    address: company.address,
    cityState: company.cityState,
    representativeName: company.representativeName,
    representativeRole: company.representativeRole,
    activityType: company.activityType,
    extraHourPct: company.extraHourPct,
    nightExtraPct: company.nightExtraPct,
    nightMode: company.nightMode,
    logoDataUrl: null,
  };

  const shiftsDTO: ShiftDTO[] = [shiftM, shiftT, shiftN, shiftP].map((s) => ({
    id: s.id,
    companyId: s.companyId,
    code: s.code,
    name: s.name,
    startTime: s.startTime,
    endTime: s.endTime,
    breakMinutes: s.breakMinutes,
  }));

  const employeesDTO: EmployeeDTO[] = [mariana, rafael, juliana, lucas].map(
    (e) => ({
      id: e.id,
      companyId: e.companyId,
      name: e.name,
      cpf: e.cpf,
      role: e.role,
      admissionDate: e.admissionDate,
      salary: e.salary,
      customWeeklyHours: e.customWeeklyHours,
      defaultShiftId: e.defaultShiftId,
      isWoman: e.isWoman,
      regime: e.regime,
    })
  );

  const monthConfigDTO: MonthConfigDTO = {
    id: monthConfig.id,
    companyId: monthConfig.companyId,
    yearMonth: monthConfig.yearMonth,
    ruleMode: monthConfig.ruleMode,
    allow8h24: monthConfig.allow8h24,
    hasCompensationAgreement: monthConfig.hasCompensationAgreement,
    allowSpreadRest: monthConfig.allowSpreadRest,
    customHolidays: [],
    removedHolidays: [],
  };

  const generated = generateMonthProposal({
    yearMonth: DEMO_YEAR_MONTH,
    operatingDays: "TODOS_DIAS",
    target: "ALL",
    employees: employeesDTO,
    shifts: shiftsDTO,
    existingEntries: [],
    prevMonthEntries: [],
    monthConfig: monthConfigDTO,
    company: companyDTO,
  });

  // Cria caso didático proposital em Mariana Costa (01/01 a 10/01 sem folga -> gera alertas reais e custo DSR)
  const entryMap = new Map(generated.map((e) => [`${e.employeeId}::${e.date}`, e]));
  for (let d = 1; d <= 10; d++) {
    const date = `${DEMO_YEAR_MONTH}-${String(d).padStart(2, "0")}`;
    entryMap.set(`${mariana.id}::${date}`, {
      employeeId: mariana.id,
      date,
      type: "WORK",
      shiftId: shiftM.id,
      customStart: null,
      customEnd: null,
      customBreak: null,
    });
  }

  await prisma.scheduleEntry.createMany({
    data: Array.from(entryMap.values()).map((e) => ({
      employeeId: e.employeeId,
      date: e.date,
      type: e.type,
      shiftId: e.shiftId,
      customStart: e.customStart,
      customEnd: e.customEnd,
      customBreak: e.customBreak,
    })),
  });

  return { companyId: company.id };
}

async function waitForServer(url: string, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/login`);
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Servidor em ${url} não respondeu em ${timeoutMs}ms.`);
}

async function startProdServer(): Promise<ChildProcess | null> {
  try {
    const res = await fetch(`${BASE_URL}/login`);
    if (res.status === 200) {
      console.log(`   Usando servidor já ativo em ${BASE_URL}`);
      return null;
    }
  } catch {
    // sobe servidor local temporário
  }

  const nextBin = path.resolve("node_modules/next/dist/bin/next");
  const port = new URL(BASE_URL).port || "3000";
  const child = spawn(process.execPath, [nextBin, "start", "-p", port], {
    env: {
      ...process.env,
      PORT: port,
      HOSTNAME: "127.0.0.1",
      NEXTAUTH_URL: BASE_URL,
      AUTH_TRUST_HOST: "true",
    },
    stdio: "inherit",
  });
  await waitForServer(BASE_URL, 35000);
  return child;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log("1. Criando cenário fictício realista no banco...");
  const { companyId } = await ensureDemoCompany();

  console.log(`2. Verificando servidor em ${BASE_URL}...`);
  const server = await startProdServer();

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      locale: "pt-BR",
      timezoneId: "America/Recife",
    });
    const page = await context.newPage();

    // Oculta o indicador flutuante do modo dev (nextjs-portal) e evita modal nativo de impressão
    await page.addInitScript(() => {
      window.print = () => {
        // evita bloquear modal nativo de impressão
      };
      const hideBadge = () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal, [data-nextjs-toast], [data-nextjs-dialog-overlay] { display: none !important; }";
        document.head?.appendChild(style);
      };
      if (document.head) hideBadge();
      else document.addEventListener("DOMContentLoaded", hideBadge);
    });

    async function cleanShot(filename: string, fullPage = false) {
      await page.evaluate(() => {
        document.querySelectorAll("nextjs-portal, [data-sonner-toast], [data-nextjs-toast]").forEach((el) => el.remove());
      });
      await page.waitForTimeout(150);
      await page.screenshot({
        path: path.join(OUT_DIR, filename),
        fullPage,
      });
    }

    // 01 - Login
    console.log("3. Capturando 01-login.png...");
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await cleanShot("01-login.png");

    // Faz login
    await page.fill("#email", ADMIN_EMAIL);
    await page.fill("#password", ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE_URL}/`, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);

    // Seleciona "Comércio Modelo Ltda"
    const companySelect = page.getByLabel("Selecionar empresa");
    await companySelect.selectOption(companyId);
    await page.waitForTimeout(900);

    // Muda para janeiro de 2027 (onde está o cenário realista 42h)
    await page.getByRole("button", { name: /Escala do mês/i }).first().click();
    await page.waitForTimeout(500);
    await page.fill("#month-picker", DEMO_YEAR_MONTH);
    await page.waitForTimeout(1000);

    // Limpa eventuais toasts antes de capturar
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      document.querySelectorAll("[data-sonner-toast]").forEach((el) => el.remove());
    });

    // 04 - Mapa da Escala do Mês
    console.log("4. Capturando 04-mapa-escala.png e 05-resumo-alertas.png...");
    await cleanShot("04-mapa-escala.png");

    // Rola até o final da grade + resumo completo (inclui Total da equipe)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(450);
    await cleanShot("05-resumo-alertas.png");

    // 02 - Cadastro de Empresas e Turnos
    console.log("5. Capturando 02-empresas-turnos.png e 03-funcionarios.png...");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .getByRole("button", { name: /Turnos e funcionários/i })
      .first()
      .click();
    await page.waitForTimeout(700);
    await cleanShot("02-empresas-turnos.png");

    // 03 - Cadastro de Funcionários (rola até o fim para mostrar formulário + 4 colaboradores)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(450);
    await cleanShot("03-funcionarios.png");

    // 06 - Escala Individual por Funcionário (seleciona explicitamente Mariana Costa)
    console.log("6. Capturando 06-escala-individual.png e 06b-preview-impressao.png...");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .getByRole("button", { name: /Escala por funcionário/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    const empSelect = page.locator("select").filter({ hasText: "Mariana Costa" }).first();
    const marianaVal = await empSelect
      .locator("option", { hasText: "Mariana Costa" })
      .getAttribute("value");
    if (marianaVal) {
      await empSelect.selectOption(marianaVal);
      await page.waitForTimeout(500);
    }
    await cleanShot("06-escala-individual.png");

    // 06b - Preview de Impressão A4 (Mariana Costa)
    await page
      .getByRole("button", { name: /Imprimir escala deste funcionário/i })
      .click();
    await page.waitForTimeout(350);
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(450);
    await cleanShot("06b-preview-impressao.png", true);
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await page.waitForTimeout(250);

    // 07 - Simulador de Escala (2 semanas)
    console.log("7. Capturando 07-simulador.png...");
    await page.getByRole("button", { name: /Simulador/i }).first().click();
    await page.waitForTimeout(700);
    await cleanShot("07-simulador.png");

    // 08 - Cálculos (R$ 3.000 — aumenta altura do viewport para mostrar totais R$ 250,00 e R$ 76,20)
    console.log("8. Capturando 08-calculos.png...");
    await page.getByRole("button", { name: /Cálculos/i }).first().click();
    await page.waitForTimeout(600);
    const salaryInput = page.locator('input[type="number"]').first();
    await salaryInput.fill("3000");
    await page.setViewportSize({ width: 1440, height: 1020 });
    await page.waitForTimeout(450);
    await cleanShot("08-calculos.png");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 09 - Mudanças na Lei
    console.log("9. Capturando 09-mudancas-lei.png...");
    await page.getByRole("button", { name: /Mudanças/i }).first().click();
    await page.waitForTimeout(700);
    await cleanShot("09-mudancas-lei.png");

    // 10 - Gerador Dinâmico de Documentos
    console.log("10. Capturando 10-documentos.png...");
    await page.getByRole("button", { name: /Documentos/i }).first().click();
    await page.waitForTimeout(800);
    await cleanShot("10-documentos.png");

    console.log(`Screenshots salvos com sucesso em ${OUT_DIR}`);
  } finally {
    await browser.close();
    if (server) server.kill("SIGTERM");
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Erro na captura de screenshots:", err);
  process.exit(1);
});
