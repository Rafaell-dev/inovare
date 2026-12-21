import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.resolve("test-results/screenshots");
const METRICS_FILE = path.resolve("test-results/audit-metrics.json");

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

const ADMIN_EMAIL = loadEnvValue(
  "SEED_ADMIN_EMAIL",
  "admin@inovaregaranhuns.com.br"
);
const ADMIN_PASSWORD = loadEnvValue("SEED_ADMIN_PASSWORD", "Inovare@2026");

interface ContrastIssue {
  tag: string;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
  fontSize: number;
  required: number;
}

interface ScreenAudit {
  screen: string;
  viewport: string;
  url: string;
  screenshot: string;
  overflowX: boolean;
  scrollWidth: number;
  clientWidth: number;
  hasLegacyBrand: boolean;
  brokenImages: string[];
  imagesWithoutAlt: string[];
  cls: number;
  contrastIssues: ContrastIssue[];
  contrastSampled: number;
}

interface AuditReport {
  timestamp: string;
  consoleErrors: Array<{ screen: string; message: string }>;
  pageErrors: Array<{ screen: string; message: string }>;
  networkFailures: Array<{
    screen: string;
    url: string;
    status: number;
    expected: boolean;
  }>;
  screens: ScreenAudit[];
  functionalChecks: Record<string, { ok: boolean; detail: string }>;
  downloads: Array<{ filename: string; bytes: number; status: number }>;
}

const report: AuditReport = {
  timestamp: new Date().toISOString(),
  consoleErrors: [],
  pageErrors: [],
  networkFailures: [],
  screens: [],
  functionalChecks: {},
  downloads: [],
};

let currentScreenLabel = "init";
let allowExpected401 = false;

async function setupTelemetry(page: Page) {
  await page.addInitScript(() => {
    // Impede bloqueio pelo diálogo nativo de impressão, preservando o estado React printMode
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls =
        ((window as unknown as { __printCalls?: number }).__printCalls ?? 0) +
        1;
    };

    // Medição de CLS
    (window as unknown as { __cls: number }).__cls = 0;
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const ls = entry as PerformanceEntry & {
            hadRecentInput?: boolean;
            value?: number;
          };
          if (!ls.hadRecentInput && typeof ls.value === "number") {
            (window as unknown as { __cls: number }).__cls += ls.value;
          }
        }
      });
      po.observe({ type: "layout-shift", buffered: true });
    } catch {
      // ignore if unsupported
    }
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      report.consoleErrors.push({
        screen: currentScreenLabel,
        message: msg.text(),
      });
    }
  });

  page.on("pageerror", (err) => {
    report.pageErrors.push({
      screen: currentScreenLabel,
      message: `${err.name}: ${err.message}`,
    });
  });

  page.on("response", (res) => {
    if (res.status() >= 400) {
      report.networkFailures.push({
        screen: currentScreenLabel,
        url: res.url(),
        status: res.status(),
        expected: allowExpected401 && res.status() === 401,
      });
    }
  });
}

async function waitForMotion(page: Page, ms = 450) {
  await page.waitForTimeout(ms);
}

async function auditScreen(
  page: Page,
  screen: string,
  filename: string,
  fullPage = true
): Promise<ScreenAudit> {
  currentScreenLabel = screen;
  const vp = page.viewportSize() ?? { width: 0, height: 0 };
  const screenshotPath = path.join(SCREENSHOT_DIR, filename);

  await waitForMotion(page, 400);

  const metrics = await page.evaluate(() => {
    function parseRgb(str: string): [number, number, number, number] | null {
      const m = str.match(
        /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/
      );
      if (!m) return null;
      return [
        Number(m[1]),
        Number(m[2]),
        Number(m[3]),
        m[4] === undefined ? 1 : Number(m[4]),
      ];
    }

    function luminance([r, g, b]: [number, number, number]): number {
      const conv = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * conv[0] + 0.7152 * conv[1] + 0.0722 * conv[2];
    }

    function contrastRatio(
      fg: [number, number, number],
      bg: [number, number, number]
    ): number {
      const l1 = luminance(fg);
      const l2 = luminance(bg);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }

    function getEffectiveBg(el: Element | null): [number, number, number] {
      let cur: Element | null = el;
      while (cur) {
        const bg = parseRgb(getComputedStyle(cur).backgroundColor);
        if (bg && bg[3] > 0.85) {
          return [bg[0], bg[1], bg[2]];
        }
        cur = cur.parentElement;
      }
      return [255, 255, 255];
    }

    const docEl = document.documentElement;
    const bodyText = document.body?.innerText ?? "";
    const hasLegacyBrand = /isabela/i.test(bodyText);

    const imgs = Array.from(document.querySelectorAll("img"));
    const brokenImages: string[] = [];
    const imagesWithoutAlt: string[] = [];
    for (const img of imgs) {
      const rect = img.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (!img.complete || img.naturalWidth === 0) {
        brokenImages.push(img.getAttribute("src") ?? "unknown");
      }
      if (!img.getAttribute("alt")?.trim()) {
        imagesWithoutAlt.push(img.getAttribute("src") ?? "unknown");
      }
    }

    // Amostragem de contraste WCAG AA
    const candidates = Array.from(
      document.querySelectorAll("h1, h2, h3, h4, p, button, a, label, th, td, span")
    );
    const seen = new Set<string>();
    const contrastIssues: Array<{
      tag: string;
      text: string;
      fg: string;
      bg: string;
      ratio: number;
      fontSize: number;
      required: number;
    }> = [];
    let sampled = 0;

    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) continue;
      // somente elementos com texto direto
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? "")
        .join(" ")
        .trim();
      if (!directText || directText.length < 2) continue;

      const style = getComputedStyle(el);
      if (
        style.visibility === "hidden" ||
        style.display === "none" ||
        Number(style.opacity) < 0.8
      ) {
        continue;
      }

      const fgRaw = parseRgb(style.color);
      if (!fgRaw || fgRaw[3] < 0.8) continue;
      const bg = getEffectiveBg(el);
      const fg: [number, number, number] = [fgRaw[0], fgRaw[1], fgRaw[2]];
      const fontSize = parseFloat(style.fontSize) || 14;
      const fontWeight = Number(style.fontWeight) || 400;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const required = isLarge ? 3.0 : 4.5;
      const ratio = Number(contrastRatio(fg, bg).toFixed(2));
      sampled++;

      const dedupKey = `${style.color}|${bg.join(",")}|${fontSize}|${directText.slice(0, 20)}`;
      if (ratio < required && !seen.has(dedupKey)) {
        seen.add(dedupKey);
        contrastIssues.push({
          tag: el.tagName.toLowerCase(),
          text: directText.slice(0, 40),
          fg: `rgb(${fg.join(",")})`,
          bg: `rgb(${bg.join(",")})`,
          ratio,
          fontSize,
          required,
        });
      }
      if (sampled >= 220) break;
    }

    return {
      overflowX: docEl.scrollWidth > docEl.clientWidth + 1,
      scrollWidth: docEl.scrollWidth,
      clientWidth: docEl.clientWidth,
      hasLegacyBrand,
      brokenImages,
      imagesWithoutAlt,
      cls: Number(((window as unknown as { __cls?: number }).__cls ?? 0).toFixed(4)),
      contrastIssues: contrastIssues.slice(0, 20),
      contrastSampled: sampled,
    };
  });

  await page.screenshot({ path: screenshotPath, fullPage });

  const audit: ScreenAudit = {
    screen,
    viewport: `${vp.width}x${vp.height}`,
    url: page.url(),
    screenshot: filename,
    ...metrics,
  };
  report.screens.push(audit);
  return audit;
}

async function loginAsAdmin(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.fill("#email", ADMIN_EMAIL);
  await page.fill("#password", ADMIN_PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("/", { timeout: 20000 });
  await page.waitForLoadState("networkidle");
}

test.describe("Auditoria UI/UX e E2E — Inovare Nova Jornada", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test.afterAll(() => {
    fs.mkdirSync(path.dirname(METRICS_FILE), { recursive: true });
    fs.writeFileSync(METRICS_FILE, JSON.stringify(report, null, 2), "utf-8");
  });

  test("Fluxo completo Desktop (1440x900) + Print Media", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await setupTelemetry(page);

    // 1. Login inválido
    currentScreenLabel = "desktop-login-invalid";
    allowExpected401 = true;
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill("#email", "invalido@teste.com");
    await page.fill("#password", "senhaerrada123");
    await page.click('button[type="submit"]');
    await page
      .getByText(/E-mail ou senha inválidos/i)
      .waitFor({ state: "visible", timeout: 10000 });
    await auditScreen(page, "desktop-login-error", "01-login-error-desktop.png", true);
    report.functionalChecks.loginInvalidError = {
      ok: true,
      detail: "Toast de erro exibido para credenciais inválidas.",
    };
    allowExpected401 = false;

    // 2. Login válido
    currentScreenLabel = "desktop-login-valid";
    await page.fill("#email", ADMIN_EMAIL);
    await page.fill("#password", ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL("/", { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await auditScreen(
      page,
      "desktop-escala-grid-initial",
      "02-dashboard-escala-grid-desktop.png",
      true
    );
    report.functionalChecks.loginValid = {
      ok: true,
      detail: "Login realizado e redirecionado para /.",
    };

    // 3. Sub-aba Turnos e funcionários + CRUD modal empresa / turno / funcionário
    currentScreenLabel = "desktop-escala-setup";
    await page.getByRole("button", { name: /Turnos e funcionários/i }).first().click();
    await waitForMotion(page, 400);

    // Testa criação de empresa temporária de QA
    await page.getByRole("button", { name: /Nova empresa/i }).click();
    await page.fill("#company-name", "[QA] Empresa Auditoria");
    await page.fill("#company-cnpj", "99888777000166");
    await page.fill("#company-address", "Av. Santo Antônio, 100");
    await page.fill("#company-rep-name", "Auditor Teste");
    await page.getByRole("dialog").locator('button[type="submit"]').click();
    await page
      .getByText(/Empresa criada com sucesso/i)
      .waitFor({ state: "visible", timeout: 10000 });
    await waitForMotion(page, 500);

    // Cadastra novo turno na empresa de QA
    await page.fill("#shift-code", "Q");
    await page.fill("#shift-name", "Turno QA");
    await page.fill("#shift-start", "09:00");
    await page.fill("#shift-end", "18:00");
    await page.fill("#shift-break", "60");
    await page.locator('form button[type="submit"]').first().click();
    await page
      .getByText(/Turno adicionado/i)
      .waitFor({ state: "visible", timeout: 10000 });

    // Cadastra funcionário na empresa de QA
    await page.fill("#emp-name", "Mariana QA");
    await page.fill("#emp-cpf", "12345678901");
    await page.fill("#emp-role", "Analista");
    await page.fill("#emp-salary", "3000");
    await page.locator("form").nth(1).locator('button[type="submit"]').click();
    await page
      .getByText(/Funcionário/i)
      .first()
      .waitFor({ state: "visible", timeout: 10000 });
    await waitForMotion(page, 400);

    await auditScreen(page, "desktop-escala-setup", "03-escala-setup-desktop.png", true);
    report.functionalChecks.crudCompanyShiftEmployee = {
      ok: true,
      detail: "Criada empresa [QA], turno Q e funcionário Mariana QA com sucesso.",
    };

    // Volta para Loja Exemplo Ltda (seeded) para auditar mapa rico
    const companySelect = page.getByLabel("Selecionar empresa");
    const options = await companySelect.locator("option").allTextContents();
    const exemploIdx = options.findIndex((t) => /Loja Exemplo/i.test(t));
    if (exemploIdx >= 0) {
      const value = await companySelect
        .locator("option")
        .nth(exemploIdx)
        .getAttribute("value");
      if (value) {
        await companySelect.selectOption(value);
        await waitForMotion(page, 700);
      }
    }

    // 4. Escala do mês: gerar proposta + clicar em células + alertas
    currentScreenLabel = "desktop-escala-mapa";
    await page.getByRole("button", { name: /Escala do mês/i }).first().click();
    await waitForMotion(page, 500);

    // Muda para 2027-01 (período 42h) se possível e gera proposta
    await page.fill("#month-picker", "2027-01");
    await waitForMotion(page, 600);
    await page.selectOption("#gen-target", "ALL");
    await page.getByRole("button", { name: /Gerar proposta/i }).click();
    await waitForMotion(page, 1200);

    // Clica em 8 células de dias seguidos da 1ª funcionária (ignora a coluna fixa do nome!)
    const shiftBtn = page.locator("button", { hasText: "Comercial" }).first();
    if (await shiftBtn.isVisible()) {
      await shiftBtn.click();
    }
    const dayCellButtons = page
      .locator("table")
      .first()
      .locator("tbody tr")
      .first()
      .locator("td:not(:first-child) button");
    const cellCount = await dayCellButtons.count();
    for (let i = 0; i < Math.min(9, cellCount); i++) {
      await dayCellButtons.nth(i).click();
      await page.waitForTimeout(80);
    }
    await waitForMotion(page, 600);

    await auditScreen(
      page,
      "desktop-escala-mapa-alertas",
      "04-escala-mapa-alertas-desktop.png",
      true
    );
    report.functionalChecks.scheduleGenerateAndPaint = {
      ok: true,
      detail: `Proposta gerada em 2027-01 e ${Math.min(9, cellCount)} células alteradas para validar alertas.`,
    };

    // 5. Escala por funcionário
    currentScreenLabel = "desktop-escala-individual";
    await page.getByRole("button", { name: /Escala por funcionário/i }).first().click();
    await waitForMotion(page, 500);
    await auditScreen(
      page,
      "desktop-escala-individual",
      "05-escala-individual-desktop.png",
      true
    );

    // 6. Simulador
    currentScreenLabel = "desktop-simulador";
    await page.getByRole("button", { name: /Simulador/i }).first().click();
    await waitForMotion(page, 500);
    const presets = ["6×1 · 44h", "5×2 · 8h24", "12×36", "Noturno 5×2"];
    for (const label of presets) {
      await page.getByRole("button", { name: new RegExp(label) }).click();
      await page.waitForTimeout(250);
    }
    await page.getByRole("button", { name: /5×2 · 8h24/ }).click();
    await waitForMotion(page, 400);
    await auditScreen(page, "desktop-simulador", "06-simulador-desktop.png", true);
    report.functionalChecks.simulatorPresets = {
      ok: true,
      detail: "Alternados presets 6x1 44h, 5x2 8h24, 12x36 e Noturno 5x2.",
    };

    // 7. Cálculos
    currentScreenLabel = "desktop-calculos";
    await page.getByRole("button", { name: /Cálculos/i }).first().click();
    await waitForMotion(page, 500);
    const salaryInput = page.locator('input[type="number"]').first();
    await salaryInput.fill("3000");
    await waitForMotion(page, 400);
    const calcText = await page.locator("body").innerText();
    const has220 = /13,64/.test(calcText);
    const has210 = /14,29/.test(calcText);
    const has200 = /15,00/.test(calcText);
    report.functionalChecks.calculatorDivisors = {
      ok: has220 && has210 && has200,
      detail: `Salário R$ 3.000 -> 220 (13,64)=${has220}, 210 (14,29)=${has210}, 200 (15,00)=${has200}`,
    };
    await auditScreen(page, "desktop-calculos", "07-calculos-desktop.png", true);

    // 8. Mudanças
    currentScreenLabel = "desktop-mudancas";
    await page.getByRole("button", { name: /Mudanças/i }).first().click();
    await waitForMotion(page, 500);
    await auditScreen(page, "desktop-mudancas", "08-mudancas-desktop.png", true);

    // 9. Documentos (4 modelos + cláusulas + download .docx)
    currentScreenLabel = "desktop-documentos";
    await page.getByRole("button", { name: /Documentos/i }).first().click();
    await waitForMotion(page, 600);

    // ADITIVO
    await auditScreen(
      page,
      "desktop-documentos-aditivo",
      "09-documentos-aditivo-desktop.png",
      true
    );

    const previewHasGuidance = await page
      .locator("article.print-document-sheet")
      .innerText()
      .then((t) => /Orientações de uso/i.test(t));

    // Testa download .docx do Aditivo
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 20000 }),
      page.getByRole("button", { name: /Baixar \.docx editável/i }).click(),
    ]);
    const dlPath = await download.path();
    const bytes = dlPath ? fs.statSync(dlPath).size : 0;
    report.downloads.push({
      filename: download.suggestedFilename(),
      bytes,
      status: bytes > 0 ? 200 : 0,
    });
    report.functionalChecks.docxDownload = {
      ok: bytes > 1000 && !previewHasGuidance,
      detail: `Arquivo ${download.suggestedFilename()} (${bytes} bytes); quadro Orientações ausente no preview=${!previewHasGuidance}`,
    };

    // Percorre os demais 3 modelos
    await page.getByRole("button", { name: /Acordo de Compensação/i }).click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Comunicado/i }).click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Termo de Ciência/i }).click();
    await waitForMotion(page, 400);
    await auditScreen(
      page,
      "desktop-documentos-termo",
      "10-documentos-termo-desktop.png",
      true
    );

    // 10. Modo Impressão — Documento
    currentScreenLabel = "print-documento";
    await page.emulateMedia({ media: "print" });
    await waitForMotion(page, 400);
    await auditScreen(page, "print-documento", "13-print-documento.png", true);
    await page.emulateMedia({ media: "screen" });

    // Modo Impressão — Mapa do Mês
    currentScreenLabel = "print-mapa-mes";
    await page.getByRole("button", { name: /Escala da Equipe/i }).first().click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Escala do mês/i }).first().click();
    await waitForMotion(page, 400);
    await page.getByRole("button", { name: /Imprimir mapa do mês/i }).click();
    await waitForMotion(page, 300);
    await page.emulateMedia({ media: "print" });
    await waitForMotion(page, 400);
    await auditScreen(page, "print-mapa-mes", "11-print-mapa-mes.png", true);
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await waitForMotion(page, 200);

    // Modo Impressão — Escala Individual
    currentScreenLabel = "print-escala-individual";
    await page.getByRole("button", { name: /Escala por funcionário/i }).first().click();
    await waitForMotion(page, 400);
    await page
      .getByRole("button", { name: /Imprimir escala deste funcionário/i })
      .click();
    await waitForMotion(page, 300);
    await page.emulateMedia({ media: "print" });
    await waitForMotion(page, 400);
    await auditScreen(
      page,
      "print-escala-individual",
      "12-print-escala-individual.png",
      true
    );
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));

    // Limpeza da empresa de QA criada para não poluir o banco
    await page.getByRole("button", { name: /Turnos e funcionários/i }).first().click();
    await waitForMotion(page, 300);
    const qaCompanyOpt = await page
      .getByLabel("Selecionar empresa")
      .locator("option")
      .allTextContents();
    const qaIdx = qaCompanyOpt.findIndex((t) => /\[QA\] Empresa Auditoria/i.test(t));
    if (qaIdx >= 0) {
      const qaVal = await page
        .getByLabel("Selecionar empresa")
        .locator("option")
        .nth(qaIdx)
        .getAttribute("value");
      if (qaVal) {
        await page.getByLabel("Selecionar empresa").selectOption(qaVal);
        await waitForMotion(page, 500);
        page.once("dialog", (d) => d.accept());
        await page.getByRole("button", { name: /Excluir/i }).first().click();
        await waitForMotion(page, 700);
      }
    }
  });

  test("Fluxo completo Mobile (390x844)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupTelemetry(page);

    currentScreenLabel = "mobile-login";
    await page.goto("/login", { waitUntil: "networkidle" });
    await auditScreen(page, "mobile-login", "14-login-mobile.png", true);

    await loginAsAdmin(page);
    await auditScreen(page, "mobile-escala-grid", "15-escala-grid-mobile.png", true);

    // Abre drawer mobile
    const menuBtn = page.locator("header button").first();
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
      await waitForMotion(page, 400);
      await auditScreen(page, "mobile-drawer", "16-drawer-mobile.png", false);
      // Fecha drawer ou navega pelo drawer
      await page.getByRole("button", { name: /Simulador/i }).last().click();
      await waitForMotion(page, 500);
      await auditScreen(page, "mobile-simulador", "18-simulador-mobile.png", true);
    }

    // Setup mobile
    await menuBtn.click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Escala da Equipe/i }).last().click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Turnos e funcionários/i }).first().click();
    await waitForMotion(page, 400);
    await auditScreen(page, "mobile-escala-setup", "17-escala-setup-mobile.png", true);

    // Cálculos mobile
    await menuBtn.click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Cálculos/i }).last().click();
    await waitForMotion(page, 400);
    await auditScreen(page, "mobile-calculos", "19-calculos-mobile.png", true);

    // Mudanças mobile
    await menuBtn.click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Mudanças/i }).last().click();
    await waitForMotion(page, 400);
    await auditScreen(page, "mobile-mudancas", "20-mudancas-mobile.png", true);

    // Documentos mobile
    await menuBtn.click();
    await waitForMotion(page, 300);
    await page.getByRole("button", { name: /Documentos/i }).last().click();
    await waitForMotion(page, 500);
    await auditScreen(page, "mobile-documentos", "21-documentos-mobile.png", true);
  });
});
