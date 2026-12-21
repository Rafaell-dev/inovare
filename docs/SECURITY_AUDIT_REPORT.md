# Relatório de Auditoria de Segurança (AppSec, LGPD & VPS) — Inovare Nova Jornada

- **Data:** 19/12/2026
- **Auditor:** `@agent-security-auditor`
- **Escopo:** `src/middleware.ts`, `src/lib/auth.ts`, `src/lib/auth.config.ts`, `src/actions/`, `src/app/api/`, `src/core/documents/`, `next.config.ts`, `Dockerfile`, `docker-compose.yml`, `package.json`
- **Suite automatizada:** [security.spec.ts](file:///d:/Projetos/inovare/tests/security/security.spec.ts)

---

## 1. Status Geral

- **Auditoria inicial:** **BLOQUEADO PARA PRODUÇÃO** *(1 Crítica, 3 Altas, 3 Médias)*
- **Após remediação cirúrgica:** **APROVADO COM RESSALVAS** *(0 Críticas; apenas 2 advisories high upstream exigindo upgrade major: `next@16` e `zod@4`, já mitigados por validação `.max(...)` estrita e headers de segurança)*

---

## 2. Vulnerabilidades Encontradas (Auditoria Inicial)

### CRÍTICA

#### C-01 · CVEs críticas em `@auth/core <= 0.41.2` (via `next-auth@5.0.0-beta.25`)
- **Arquivo:** [package.json](file:///d:/Projetos/inovare/package.json)
- **Vetor:** `npm audit --omit=dev` reportou `@auth/core <= 0.41.2` com **bypass de normalização Unicode de e-mail (`GHSA-7rqj-j65f-68wh`)**, exceção não tratada em header Bearer malformado (`GHSA-xmf8-cvqr-rfgj`) e falha de vínculo OAuth state/nonce/PKCE (`GHSA-x445-f3h2-j279`).
- **Correção:** Atualizar `next-auth` para `5.0.0-beta.32` (elimina as vulnerabilidades críticas de `@auth/core`).

---

### ALTA

#### A-01 · Ausência de Security Headers HTTP e `X-Powered-By` exposto
- **Arquivo:** [next.config.ts](file:///d:/Projetos/inovare/next.config.ts)
- **Vetor:** Sem `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e `Strict-Transport-Security`, a aplicação fica exposta a clickjacking e MIME sniffing; `X-Powered-By: Next.js` facilita fingerprinting.
- **Correção:** Configurar `poweredByHeader: false` e `async headers()` em `next.config.ts`.

#### A-02 · Validação Zod sem limites anti-DoS e sem `.strict()` no importador de backup JSON e Actions
- **Arquivos:** [company.ts](file:///d:/Projetos/inovare/src/actions/company.ts), [schedule.ts](file:///d:/Projetos/inovare/src/actions/schedule.ts), [workspace.ts](file:///d:/Projetos/inovare/src/actions/workspace.ts), [register/route.ts](file:///d:/Projetos/inovare/src/app/api/auth/register/route.ts)
- **Vetor:** `backupSchema` aceitava arrays ilimitados (`shifts`, `employees`, `entries`, `customHolidays` sem regex `YYYY-MM-DD`) e objetos não-estritos (risco de DoS de memória/banco e mass assignment). `bulkUpsertScheduleEntries` não tinha limite `.max(...)`, `getCompanyWorkspace` não validava `yearMonth`, e `/api/auth/register` não limitava tamanho máximo de `password` (bcrypt trunca >72 bytes) ou `name`/`email`.
- **Correção:** Extrair `companyBackupSchema` estrito (`.strict()` + `.max(...)` + regex de datas) em `src/lib/backup-schema.ts`, aplicar limites em `schedule.ts`, `workspace.ts` e `register/route.ts` (com bcrypt `12` rounds).

#### A-03 · Senhas/segredos padrão hardcoded como fallback no `docker-compose.yml`
- **Arquivo:** [docker-compose.yml](file:///d:/Projetos/inovare/docker-compose.yml#L8-L34)
- **Vetor:** Fallbacks `:-inovare_secret` para `POSTGRES_PASSWORD`/`DATABASE_URL` e `:-Inovare@2026` para `SEED_ADMIN_PASSWORD` permitem subir produção acidentalmente com credenciais públicas triviais.
- **Correção:** Exigir `${POSTGRES_PASSWORD:?Defina POSTGRES_PASSWORD no .env}` e `${AUTH_SECRET:?Defina AUTH_SECRET no .env}`, removendo a senha padrão hardcoded de `SEED_ADMIN_PASSWORD`.

---

### MÉDIA

#### M-01 · Possível enumeração temporal de usuários no login (`src/lib/auth.ts`)
- **Arquivo:** [auth.ts](file:///d:/Projetos/inovare/src/lib/auth.ts#L26-L31)
- **Vetor:** Quando o e-mail não existe, `authorize` retorna `null` sem executar `bcrypt.compare`, criando diferença mensurável de latência em relação a e-mail existente com senha inválida.
- **Correção:** Executar `bcrypt.compare` contra um hash dummy constante quando `!user`, e adicionar `.max(254)`/`.max(72)` em `credentialsSchema`.

#### M-02 · Ausência de sanitização explícita de caracteres de controle XML 1.0 no `.docx`
- **Arquivo:** [docx-builder.ts](file:///d:/Projetos/inovare/src/core/documents/docx-builder.ts#L70-L84)
- **Vetor:** Caracteres de controle ilegais (`\u0000`–`\u0008`, `\u000B`, `\u000C`, `\u000E`–`\u001F`) em dados importados/digitados podem corromper o XML interno do `.docx` gerado.
- **Correção:** Exportar e aplicar `sanitizeXmlText()` em todos os `TextRun`s de `docx-builder.ts`.

#### M-03 · Log de objeto de erro completo em rotas de API
- **Arquivos:** [generate/route.ts](file:///d:/Projetos/inovare/src/app/api/documents/generate/route.ts#L247), [register/route.ts](file:///d:/Projetos/inovare/src/app/api/auth/register/route.ts#L62)
- **Vetor:** `console.error(..., error)` pode imprimir payloads/objetos Prisma contendo dados pessoais (LGPD: CPF, e-mail, salário) nos logs do container.
- **Correção:** Logar apenas `error instanceof Error ? error.message : "Erro interno"`.

---

### PONTOS POSITIVOS CONFIRMADOS
- **Isolamento Multi-Tenant:** Todas as 18 Server Actions (`workspace`, `company`, `shift`, `employee`, `schedule`) chamam `requireUserId()` e filtram por `userId` / `company: { userId }` em **todas** as queries Prisma (zero IDOR).
- **Sem injeção de código/SQL:** `0` ocorrências de `$queryRaw`, `$executeRaw`, `dangerouslySetInnerHTML`, `eval(`, `new Function`, `fs.readFile` ou `path.join` em `src/`.
- **Sem vazamento de `passwordHash`:** Apenas referenciado em `register/route.ts` (escrita) e `auth.ts` (comparação); nunca retornado ao cliente.
- **Path Traversal no `.docx`:** Templates são 100% em código TypeScript (`templates.ts`), sem leitura de arquivos do disco; `safeFileName` sanitiza caracteres inválidos no `Content-Disposition`; header `Cache-Control: no-store` presente.
- **Hardening Docker:** `Dockerfile` roda como usuário não-root (`USER nextjs`), e `docker-compose.yml` **não expõe** a porta `5432` do PostgreSQL no host (apenas rede interna Docker). `.env` está no `.gitignore`.

---

## 3. Checklist LGPD & VPS

| Item | Status | Observação |
| :--- | :---: | :--- |
| Proteção de CPF / Salário / CNPJ contra acesso cross-tenant | ✅ | Validado por `userId` em todas as queries Prisma |
| `passwordHash` nunca exposto em JSON/DTOs | ✅ | Verificado estaticamente e em teste E2E |
| `Cache-Control: no-store` em downloads com PII (`.docx`) | ✅ | Presente em `/api/documents/generate` |
| Container rodando com usuário non-root (`USER nextjs`) | ✅ | Confirmado em `Dockerfile:33` |
| Porta `5432` do Postgres restrita à rede interna Docker | ✅ | Sem seção `ports:` em `postgres` no `docker-compose.yml` |
| `.env` ignorado no `.gitignore` | ✅ | Confirmado |
| `HTTPS` / `HSTS` em produção | ⚠️ | Ativado via header HSTS em `NODE_ENV=production`; configurar reverse proxy (Nginx/Caddy/Traefik) com TLS na VPS |
| Rate limiting em `/api/auth/*` | ℹ️ | Recomendado configurar `limit_req` no Nginx/Caddy da VPS (ou Redis) em produção |

---

## 4. Vulnerabilidades Conhecidas de Build/Upstream (Observação)
- `npm audit --omit=dev` ainda sinaliza `postcss` (via `next@15.5.x`, exige upgrade major para `next@16`) e `zod@3.24` (upgrade major para `zod@4`). Ambos exigem migração major fora do escopo desta correção cirúrgica; no caso de `zod`, os novos limites `.max(...)` em todos os arrays e strings mitigam diretamente o vetor de exaustão de memória (`GHSA-mrhx-c7xc-m3w5`).

---

## 5. Resultado Pós-Remediação (Verificado)

| Item | Antes | Depois | Status |
| :--- | :--- | :--- | :---: |
| `C-01` (`next-auth` / `@auth/core`) | `5.0.0-beta.25` (2 críticas) | `5.0.0-beta.32` (`0` críticas no `npm audit --omit=dev`) | ✅ Corrigido |
| `A-01` (Headers HTTP / `X-Powered-By`) | Ausentes / exposto | `DENY`, `nosniff`, `strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS em prod, `poweredByHeader: false` | ✅ Corrigido |
| `A-02` (Zod estrito / anti-DoS) | Sem `.strict()` / `.max()` | `companyBackupSchema` em [backup-schema.ts](file:///d:/Projetos/inovare/src/lib/backup-schema.ts) + limites em `schedule.ts`, `workspace.ts`, `register/route.ts` | ✅ Corrigido |
| `A-03` (`docker-compose.yml`) | Fallbacks hardcoded | `${POSTGRES_PASSWORD:?}` e `${AUTH_SECRET:?}` obrigatórios; sem senha padrão hardcoded em `SEED_ADMIN_PASSWORD` | ✅ Corrigido |
| `M-01` (Enumeração temporal) | Retorno rápido se `!user` | `bcrypt.compare` dummy constante em [auth.ts](file:///d:/Projetos/inovare/src/lib/auth.ts) + `.max(254)`/`.max(72)` | ✅ Corrigido |
| `M-02` (Controle XML `.docx`) | Sem sanitização explícita | `sanitizeXmlText()` aplicado a todos os `TextRun`s em [docx-builder.ts](file:///d:/Projetos/inovare/src/core/documents/docx-builder.ts) | ✅ Corrigido |
| `M-03` (Logs de erro API) | `error` bruto logado | Log sanitizado apenas com `error.message` | ✅ Corrigido |

### Verificações Executadas
- **`npm run test:security` (`tests/security/security.spec.ts`):** **5/5 passed** (`5,02s`) — bloqueio 401/307, headers HTTP ativos, bloqueio IDOR multi-tenant entre 2 usuários reais + `no-store`, ausência de `passwordHash`, rejeição de mass assignment/oversized/datas inválidas e sanitização XML.
- **`npm test` (`src/core/labor-rules/__tests__/labor-rules.test.ts`):** **16/16 passed**.
- **`npm audit --omit=dev`:** **0 vulnerabilidades críticas** (restam apenas upstream `postcss`/`next@16` e `zod@4`).
