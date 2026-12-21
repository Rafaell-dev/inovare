# Sistema Nova Jornada — Inovare Contabilidade

Plataforma full-stack **Next.js** desenvolvida para a **Inovare Contabilidade e Consultoria** apoiar escritórios e empresas clientes na adequação à transição da jornada de trabalho (**EC 141/2026**, **Decreto 13.173/2026**, **Portarias MTE 2.041/2026 e 2.141/2026** e liminar nas **ADIs 8.041/8.042**).

---

## Principais Recursos

- **Gestão Multi-Empresa e Isolamento por Usuário:** CRUD de empresas, backup/restauração JSON validado e autenticação via **Auth.js v5** (Credentials + bcrypt 12 rounds + JWT).
- **Motor de Regras Trabalhistas Desacoplado (`src/core/labor-rules/`):** TypeScript puro, sem dependência de React ou Prisma, cobrindo transição `44h → 42h → 40h`, divisores `220 → 210 → 200`, 2 folgas semanais, limite de 6 dias seguidos (TST OJ 410), domingo da mulher (CLT art. 386) e do comércio (Lei 10.101/2000), interjornada `11h/35h`, turno noturno reduzido (`6h51`), `12×36`, `Telemarketing` e geração automática de escalas.
- **Simulador de 2 Semanas e Calculadora:** 6 presets rápidos (`6×1`, `5×2 8h24`, `5×2 8h`, `6×1 7h20`, `12×36`, `Noturno 5×2`), comparativo de divisores e estimativa de custo com reflexo no DSR (`1/6`).
- **Gerador Dinâmico de Documentos (`.docx` + Preview A4 + PDF):** Aditivo de Alteração de Jornada, Acordo Individual de Compensação, Comunicado aos Colaboradores e Termo de Ciência da Escala Mensal, com cláusulas condicionais `(OPÇÃO)` e **upload opcional de logomarca por empresa**.
- **Impressão Profissional (`@media print`):** Mapa do Mês (A4 paisagem), Escala Individual de Todos (1 página por funcionário com assinatura) e Escala Individual do Funcionário.
- **Manual do Usuário em PDF:** [docs/MANUAL_NOVA_JORNADA_INOVARE.pdf](docs/MANUAL_NOVA_JORNADA_INOVARE.pdf)

---

## Arquitetura do Monorepo

```text
├── prisma/
│   ├── schema.prisma          # Modelagem PostgreSQL (User, Company, Shift, Employee, MonthConfig, ScheduleEntry)
│   └── seed.ts                # Seed de usuário admin e empresa exemplo
├── public/images/             # Logos SVG oficiais Inovare (claro e escuro)
├── scripts/
│   ├── capture-docs-screenshots.ts  # Captura Retina 2x para o manual
│   └── generate-manual.ts           # Gera docs/MANUAL_NOVA_JORNADA_INOVARE.pdf
├── src/
│   ├── actions/               # Server Actions com Zod e isolamento multi-tenant (requireUserId)
│   ├── app/
│   │   ├── (auth)/            # Telas de Login e Cadastro
│   │   ├── (dashboard)/       # Shell principal protegido
│   │   └── api/               # Auth.js, /api/auth/register e /api/documents/generate
│   ├── components/            # UI Inovare (Tailwind, shadcn/ui, Framer Motion)
│   ├── core/
│   │   ├── labor-rules/       # Motor puro + config.ts centralizado + testes Vitest
│   │   └── documents/         # Templates, extenso pt-BR e docx-builder (com ImageRun)
│   ├── lib/                   # prisma, auth, backup-schema, logo-upload, utils
│   ├── types/domain.ts        # Contratos TypeScript compartilhados
│   └── middleware.ts          # Proteção Edge-safe das rotas
├── tests/
│   ├── e2e/                   # Auditoria UI/UX Playwright (Desktop, Mobile e Print)
│   └── security/              # Testes AppSec (401, headers, IDOR, Zod, XML, logo XSS)
├── docs/                      # Manual PDF, auditorias UX/UI e Segurança, guia de manutenção
├── Dockerfile                 # Multi-stage standalone com usuário non-root (nextjs)
└── docker-compose.yml         # PostgreSQL 16 (rede interna) + App Next.js
```

---

## Variáveis de Ambiente (`.env.example`)

| Variável | Obrigatória | Descrição |
| :--- | :---: | :--- |
| `POSTGRES_USER` | Sim | Usuário do PostgreSQL no Docker Compose |
| `POSTGRES_PASSWORD` | Sim | Senha forte do PostgreSQL (sem fallback hardcoded no Compose) |
| `POSTGRES_DB` | Sim | Nome do banco (ex.: `nova_jornada`) |
| `DATABASE_URL` | Sim | String de conexão Prisma (`postgresql://...`) |
| `AUTH_SECRET` | Sim | Segredo forte do Auth.js (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | Sim | URL pública da aplicação (ex.: `https://jornada.suaempresa.com.br`) |
| `AUTH_TRUST_HOST` | Sim | `true` quando atrás de proxy reverso / Docker |
| `SEED_ADMIN_NAME` | Opcional | Nome do usuário admin criado por `npm run db:seed` |
| `SEED_ADMIN_EMAIL` | Opcional | E-mail do admin inicial |
| `SEED_ADMIN_PASSWORD` | Opcional | Senha do admin inicial (obrigatória para executar seed seguro em produção) |
| `APP_PORT` | Opcional | Porta publicada pelo app no host (padrão `3000`) |

---

## Setup Local (Desenvolvimento)

```powershell
# 1. Instale as dependências
npm install --legacy-peer-deps

# 2. Copie e ajuste o .env
Copy-Item .env.example .env

# 3. Suba o PostgreSQL (se não tiver instalado localmente)
docker run -d --name inovare-pg -e POSTGRES_USER=inovare -e POSTGRES_PASSWORD=sua_senha_forte -e POSTGRES_DB=nova_jornada -p 5432:5432 postgres:16-alpine

# 4. Crie as tabelas, gere o Prisma Client e popule o admin inicial
npx prisma db push
npx prisma generate
npm run db:seed

# 5. Inicie em modo desenvolvimento
npm run dev
```

Acesse **http://localhost:3000**.

---

## Testes, Build e Documentação

| Comando | Finalidade |
| :--- | :--- |
| `npm test` | Testes unitários do motor de regras trabalhistas (Vitest) |
| `npm run test:security` | Testes de segurança: auth 401/307, headers HTTP, IDOR, Zod, XML e logo XSS |
| `npx playwright test` | Auditoria E2E UI/UX em Desktop (`1440×900`), Mobile (`390×844`) e Print |
| `npx tsc --noEmit` | Checagem estrita de tipos TypeScript |
| `npm run build` | Build de produção Next.js (`output: "standalone"`) |
| `npm run docs:capture` | Recaptura os prints Retina 2× em `docs/assets/screenshots/` |
| `npm run docs:manual` | Regenera `docs/MANUAL_NOVA_JORNADA_INOVARE.pdf` |

---

## Deploy em VPS (Docker Compose)

```bash
# 1. Clone o repositório e crie o .env de produção
cp .env.example .env
nano .env
# Defina POSTGRES_PASSWORD forte, AUTH_SECRET (openssl rand -base64 32),
# NEXTAUTH_URL=https://seu-dominio.com.br e SEED_ADMIN_PASSWORD forte.

# 2. Suba PostgreSQL (rede interna) + App Next.js standalone
docker compose up -d --build

# 3. Sincronize o schema e crie o usuário admin inicial
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

### Recomendações de Produção (Segurança)
- Coloque o container `app` (porta `3000`) atrás de um **proxy reverso com HTTPS/TLS** (Nginx, Caddy ou Traefik).
- A porta `5432` do PostgreSQL **não é exposta** publicamente pelo `docker-compose.yml`.
- Configure **rate limiting** no proxy reverso para `/api/auth/*` e backups diários automáticos do volume `pgdata` (`pg_dump`).
- Consulte os relatórios completos em [docs/UX_UI_AUDIT_REPORT.md](docs/UX_UI_AUDIT_REPORT.md), [docs/SECURITY_AUDIT_REPORT.md](docs/SECURITY_AUDIT_REPORT.md) e o guia de manutenção legal em [docs/MANUTENCAO_REGRAS.md](docs/MANUTENCAO_REGRAS.md).

---

**Inovare Contabilidade e Consultoria** · R. Gen. Manoel Rabêlo, 66 - A, Heliópolis, Garanhuns/PE · [www.inovaregaranhuns.com.br](https://www.inovaregaranhuns.com.br)
# inovare
