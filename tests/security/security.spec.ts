import { describe, it, expect, afterAll } from "vitest";
import { createPrismaClient } from "@/lib/prisma";
import { companyBackupSchema, logoDataUrlSchema } from "@/lib/backup-schema";
import { ADMIN_BASE_PATH, ADMIN_LOGIN_PATH } from "@/lib/admin-path";
import {
  generateRandomPassword,
  isPasswordExpired,
  validatePasswordStrength,
} from "@/lib/password-policy";
import { buildDocxBuffer, sanitizeXmlText } from "@/core/documents/docx-builder";
import { buildRenderedDocument } from "@/core/documents/templates";

const BASE_URL = process.env.SEC_TEST_BASE_URL || "http://localhost:3000";
const prisma = createPrismaClient();

const createdEmails: string[] = [];

async function registerUser(tag: string) {
  const email = `qa-sec-${tag}-${Date.now()}@inovare-sec.test`;
  const password = `SecTest@${Math.random().toString(36).slice(2, 10)}!1`;
  createdEmails.push(email);

  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `QA Security ${tag}`,
      email,
      password,
    }),
  });

  const body = (await res.json()) as Record<string, unknown>;
  return { email, password, res, body };
}

async function activateUser(email: string) {
  return prisma.user.update({
    where: { email },
    data: { status: "ACTIVE", approvedAt: new Date() },
  });
}

function mergeCookies(jar: Map<string, string>, headers: Headers) {
  const setCookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : (() => {
          const single = headers.get("set-cookie");
          return single ? [single] : [];
        })();

  for (const raw of setCookies) {
    const first = raw.split(";")[0];
    const eqIdx = first.indexOf("=");
    if (eqIdx > 0) {
      const k = first.slice(0, eqIdx).trim();
      const v = first.slice(eqIdx + 1).trim();
      if (v) jar.set(k, v);
      else jar.delete(k);
    }
  }
}

function cookieHeader(jar: Map<string, string>): string {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function loginWithCredentials(email: string, password: string) {
  const jar = new Map<string, string>();

  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
  mergeCookies(jar, csrfRes.headers);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };

  const form = new URLSearchParams({
    csrfToken,
    email,
    password,
    callbackUrl: `${BASE_URL}/`,
    json: "true",
  });

  const loginRes = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader(jar),
    },
    body: form.toString(),
    redirect: "manual",
  });
  mergeCookies(jar, loginRes.headers);

  return { jar, status: loginRes.status };
}

describe("Auditoria de Segurança — Inovare Nova Jornada", () => {
  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it("bloqueia acesso não autenticado em / e /api/documents/generate (401)", async () => {
    const pageRes = await fetch(`${BASE_URL}/`, { redirect: "manual" });
    expect([302, 303, 307, 308]).toContain(pageRes.status);
    expect(pageRes.headers.get("location") ?? "").toContain("/login");

    // Área admin tem rota própria de login independente de /login
    const adminUnauthRes = await fetch(`${BASE_URL}${ADMIN_BASE_PATH}`, {
      redirect: "manual",
    });
    expect([302, 303, 307, 308]).toContain(adminUnauthRes.status);
    expect(adminUnauthRes.headers.get("location") ?? "").toContain(
      ADMIN_LOGIN_PATH
    );

    const adminLoginRes = await fetch(`${BASE_URL}${ADMIN_LOGIN_PATH}`);
    expect(adminLoginRes.status).toBe(200);

    // Atrás de proxy reverso em produção, nunca pode redirecionar para localhost:3000
    const proxiedRes = await fetch(`${BASE_URL}/`, {
      redirect: "manual",
      headers: {
        "x-forwarded-host": "jornada.inovaregaranhuns.com.br",
        "x-forwarded-proto": "https",
      },
    });
    expect([302, 303, 307, 308]).toContain(proxiedRes.status);
    const proxiedLoc = proxiedRes.headers.get("location") ?? "";
    expect(proxiedLoc).toContain("https://jornada.inovaregaranhuns.com.br/login");
    expect(proxiedLoc).not.toContain("localhost");

    const healthRes = await fetch(`${BASE_URL}/api/health`);
    expect(healthRes.status).toBe(200);

    const docRes = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: "fake-id",
      }),
    });
    expect(docRes.status).toBe(401);
  });

  it("retorna headers HTTP de segurança e oculta X-Powered-By", async () => {
    const res = await fetch(`${BASE_URL}/login`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-frame-options")?.toUpperCase()).toBe("DENY");
    expect(res.headers.get("x-content-type-options")?.toLowerCase()).toBe(
      "nosniff"
    );
    expect(res.headers.get("referrer-policy")).toBeTruthy();
    expect(res.headers.get("permissions-policy")).toBeTruthy();
    expect(res.headers.get("x-powered-by")).toBeNull();
  });

  it("impede login de usuário PENDING, bloqueia /admin para USER e revoga sessão ao suspender", async () => {
    const pendingUser = await registerUser("pending");
    expect(pendingUser.res.status).toBe(201);
    expect(pendingUser.body.pendingApproval).toBe(true);

    const dbPending = await prisma.user.findUniqueOrThrow({
      where: { email: pendingUser.email },
      include: { companies: true },
    });
    expect(dbPending.status).toBe("PENDING");

    // Usuário PENDING não consegue autenticar e não acessa /api/documents/generate
    const pendingSession = await loginWithCredentials(
      pendingUser.email,
      pendingUser.password
    );
    const pendingDocRes = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(pendingSession.jar),
      },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: dbPending.companies[0].id,
      }),
    });
    expect(pendingDocRes.status).toBe(401);

    // Após aprovação (ACTIVE), consegue logar mas USER comum é redirecionado da rota admin para /
    await activateUser(pendingUser.email);
    const activeSession = await loginWithCredentials(
      pendingUser.email,
      pendingUser.password
    );
    const adminRes = await fetch(`${BASE_URL}${ADMIN_BASE_PATH}`, {
      redirect: "manual",
      headers: { Cookie: cookieHeader(activeSession.jar) },
    });
    expect([302, 303, 307, 308]).toContain(adminRes.status);
    const loc = adminRes.headers.get("location") ?? "";
    expect(loc.endsWith("/") || loc === "/").toBe(true);

    // Rota óbvia antiga /admin não deve existir (404)
    const oldAdminRes = await fetch(`${BASE_URL}/admin`, {
      redirect: "manual",
      headers: { Cookie: cookieHeader(activeSession.jar) },
    });
    expect(oldAdminRes.status).toBe(404);

    // Confirma que a sessão ativa funciona antes da suspensão
    const beforeSuspend = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(activeSession.jar),
      },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: dbPending.companies[0].id,
      }),
    });
    expect(beforeSuspend.status).toBe(200);

    // Ao suspender e incrementar sessionVersion, a sessão existente cai imediatamente (401)
    await prisma.user.update({
      where: { email: pendingUser.email },
      data: {
        status: "SUSPENDED",
        sessionVersion: { increment: 1 },
      },
    });
    const afterSuspend = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(activeSession.jar),
      },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: dbPending.companies[0].id,
      }),
    });
    expect(afterSuspend.status).toBe(401);
  });

  it("impede IDOR multi-tenant entre Usuário A e Usuário B e não vaza passwordHash", async () => {
    const userA = await registerUser("a");
    const userB = await registerUser("b");

    expect(userA.res.status).toBe(201);
    expect(userB.res.status).toBe(201);
    expect(JSON.stringify(userA.body)).not.toContain("passwordHash");
    expect(JSON.stringify(userB.body)).not.toContain("passwordHash");

    await activateUser(userA.email);
    await activateUser(userB.email);

    const dbUserA = await prisma.user.findUniqueOrThrow({
      where: { email: userA.email },
      include: { companies: true },
    });
    const companyA = dbUserA.companies[0];
    expect(companyA).toBeTruthy();

    const sessionA = await loginWithCredentials(userA.email, userA.password);
    const sessionB = await loginWithCredentials(userB.email, userB.password);

    // Usuário B tenta gerar documento com companyId de Usuário A -> BLOQUEADO (403/404)
    const idorRes = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(sessionB.jar),
      },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: companyA.id,
      }),
    });
    expect([403, 404]).toContain(idorRes.status);
    expect(idorRes.headers.get("content-type") ?? "").not.toContain(
      "wordprocessingml"
    );

    // Usuário A acessa sua própria empresa -> PERMITIDO (200 + no-store)
    const ownRes = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(sessionA.jar),
      },
      body: JSON.stringify({
        template: "COMUNICADO",
        companyId: companyA.id,
      }),
    });
    expect(ownRes.status).toBe(200);
    expect(ownRes.headers.get("content-type") ?? "").toContain(
      "wordprocessingml"
    );
    expect(ownRes.headers.get("cache-control") ?? "").toContain("no-store");
    const buf = await ownRes.arrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(2000);
  });

  it("rejeita payloads inválidos, mass assignment e oversized no /api/documents/generate e backup JSON", async () => {
    const user = await registerUser("val");
    await activateUser(user.email);
    const session = await loginWithCredentials(user.email, user.password);

    // Payload inválido (template inexistente + scheduleRows > 14)
    const badDocRes = await fetch(`${BASE_URL}/api/documents/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(session.jar),
      },
      body: JSON.stringify({
        template: "../../etc/passwd",
        companyId: "abc",
        scheduleRows: Array.from({ length: 20 }, () => ({
          daysLabel: "Seg",
          startTime: "08:00",
          breakRange: "1h",
          endTime: "17:00",
          dailyHoursLabel: "8h",
        })),
      }),
    });
    expect(badDocRes.status).toBe(400);

    // Backup com campo extra (mass assignment) deve falhar em .strict()
    const massAssign = companyBackupSchema.safeParse({
      version: 1,
      exportedAt: new Date().toISOString(),
      company: {
        name: "Empresa",
        userId: "outro-usuario", // proibido!
      },
      shifts: [],
      employees: [],
      monthConfigs: [],
      entries: [],
    });
    expect(massAssign.success).toBe(false);

    // Backup com shifts > 100 (DoS) deve falhar
    const oversized = companyBackupSchema.safeParse({
      version: 1,
      exportedAt: new Date().toISOString(),
      company: { name: "Empresa" },
      shifts: Array.from({ length: 101 }, (_, i) => ({
        legacyKey: `s${i}`,
        code: "M",
        name: "Turno",
        startTime: "08:00",
        endTime: "17:00",
        breakMinutes: 60,
      })),
      employees: [],
      monthConfigs: [],
      entries: [],
    });
    expect(oversized.success).toBe(false);

    // Backup com data inválida em customHolidays deve falhar
    const badHoliday = companyBackupSchema.safeParse({
      version: 1,
      exportedAt: new Date().toISOString(),
      company: { name: "Empresa" },
      shifts: [],
      employees: [],
      monthConfigs: [
        {
          yearMonth: "2027-01",
          customHolidays: ["<script>alert(1)</script>"],
        },
      ],
      entries: [],
    });
    expect(badHoliday.success).toBe(false);
  });

  it("remove caracteres de controle XML 1.0 ilegais no gerador .docx", () => {
    const raw = "João\u0000 Silva\u0007\u000B — Cargo\u000C OK\nLinha 2";
    const cleaned = sanitizeXmlText(raw);
    expect(cleaned).toBe("João Silva — Cargo OK\nLinha 2");
    expect(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(cleaned)).toBe(false);
  });

  it("valida logoDataUrlSchema (bloqueia SVG XSS, aceita PNG) e embute logo no .docx", async () => {
    // Rejeita SVG inline (vetor Stored XSS)
    expect(
      logoDataUrlSchema.safeParse(
        "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+"
      ).success
    ).toBe(false);

    // PNG 1x1 válido
    const png1x1 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    expect(logoDataUrlSchema.safeParse(png1x1).success).toBe(true);

    const rendered = buildRenderedDocument({
      template: "COMUNICADO",
      company: {
        id: "c1",
        userId: "u1",
        name: "Empresa Teste",
        cnpj: "",
        address: "",
        cityState: "Garanhuns/PE",
        representativeName: "Resp",
        representativeRole: "Sócio",
        activityType: "GERAL",
        extraHourPct: 50,
        nightExtraPct: 20,
        nightMode: "URBANO",
        logoDataUrl: png1x1,
      },
      employee: null,
      shift: null,
      payload: {
        template: "COMUNICADO",
        companyId: "c1",
        optRevezamento: false,
        optMulher: false,
        opt8h24: false,
        opt8h24Basis: "STF",
        opt12x36: false,
      },
      monthConfig: {
        companyId: "c1",
        yearMonth: "2027-01",
        ruleMode: "AUTO",
        allow8h24: false,
        hasCompensationAgreement: false,
        allowSpreadRest: false,
        customHolidays: [],
        removedHolidays: [],
      },
    });

    const bufWithLogo = await buildDocxBuffer(rendered, {
      logoDataUrl: png1x1,
      companyName: "Empresa Teste",
    });
    expect(bufWithLogo.length).toBeGreaterThan(5000);
    // Verifica que o ZIP do .docx contém word/media/ (imagem embutida)
    expect(bufWithLogo.includes(Buffer.from("word/media/"))).toBe(true);
  });

  it("gera primeiras senhas aleatórias fortes e detecta expiração na rotação", () => {
    const p1 = generateRandomPassword(14);
    const p2 = generateRandomPassword(14);
    expect(p1).not.toBe(p2);
    expect(validatePasswordStrength(p1).ok).toBe(true);
    expect(validatePasswordStrength(p2).ok).toBe(true);
    expect(validatePasswordStrength("fraca1").ok).toBe(false);

    const now = new Date("2026-12-23T12:00:00Z");
    const oldChanged = new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000);
    const freshChanged = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    expect(
      isPasswordExpired({ passwordChangedAt: oldChanged, passwordExpiresAt: null }, now)
    ).toBe(true);
    expect(
      isPasswordExpired({ passwordChangedAt: freshChanged, passwordExpiresAt: null }, now)
    ).toBe(false);
    expect(
      isPasswordExpired(
        {
          passwordChangedAt: freshChanged,
          passwordExpiresAt: new Date(now.getTime() - 1000),
        },
        now
      )
    ).toBe(true);
  });
});
