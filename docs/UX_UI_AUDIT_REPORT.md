# Relatório de Auditoria UI/UX, Acessibilidade e QA E2E — Inovare Nova Jornada

- **Data da auditoria:** 19/12/2026
- **Auditor:** `@agent-ux-playwright-reviewer` (Playwright + Chromium)
- **Ambiente auditado:** `http://localhost:3000` (PostgreSQL `inovare-pg` populado via `prisma db push` + `npm run db:seed`)
- **Viewports:** Desktop (`1440×900`), Mobile (`390×844`) e Print Media (`@media print`)
- **Suite E2E:** [full-audit.spec.ts](file:///d:/Projetos/inovare/tests/e2e/full-audit.spec.ts)
- **Métricas brutas:** [audit-metrics.json](file:///d:/Projetos/inovare/test-results/audit-metrics.json)
- **Screenshots:** `test-results/screenshots/` (21 capturas)

---

## 1. Resumo Executivo

- **Nota geral de UI/UX:** **8,2 / 10** — Identidade visual Inovare muito bem aplicada (navy `#0D3B77` / `#092243`, laranja `#E4770C` / `#FE7001`, tipografia `Raleway` + `Inter`, logos SVG nítidos), excelente legibilidade nos fluxos principais, animações Framer Motion suaves (`CLS` praticamente zero) e gerador `.docx` funcional. Os pontos que impedem nota ≥ 9,5 são um bug bloqueante na **impressão/PDF da aba Documentos**, uma **sobreposição no seletor de mês** e ajustes finos de **contraste WCAG AA** no laranja e **compactação da grade em `1440px`**.
- **Status dos testes E2E:** **2/2 Passed** (`53,5s` — Desktop + Print + Mobile).

### Quadro de Métricas Automatizadas

| Indicador | Resultado | Status |
| :--- | :---: | :---: |
| `console.error` | `0` | ✅ OK |
| `pageerror` (exceções não tratadas) | `0` | ✅ OK |
| Falhas de rede (`HTTP >= 400` inesperadas) | `0` | ✅ OK |
| Overflow horizontal global (`scrollWidth > clientWidth`) | `0 / 21` telas | ✅ OK |
| Imagens quebradas ou sem `alt` | `0` | ✅ OK |
| Resíduos de marca legada (`isabela`) | `0` ocorrências | ✅ OK |
| CLS (Cumulative Layout Shift) | `0.0000` – `0.0002` | ✅ Excelente |
| Download `.docx` (`POST /api/documents/generate`) | `15.394 bytes` (HTTP 200) | ✅ OK |
| Quadro "Orientações de uso" ausente no preview/DOCX | Confirmado (`true`) | ✅ OK |
| Cálculo Ana Souza (jan/2027, 14h HE 50% + DSR 1/6) | `R$ 280,00` exato | ✅ OK |
| Divisores Cálculos (R$ 3.000 → 220 / 210 / 200) | `13,64 / 14,29 / 15,00` | ✅ OK |
| Alertas legais na visão individual (4/4 cenários) | CLT 386, OJ 410, 42h, 2 folgas | ✅ OK |

> **Nota sobre falso-positivos do coletor de contraste:** Textos brancos sobre gradientes CSS (`inovare-gradient` no painel esquerdo de `/login`, header de `Mudanças` e card `Custo extra mensal` no `Simulador`) foram sinalizados pelo script como fundo branco porque `getComputedStyle(...).backgroundColor` retorna `rgba(0,0,0,0)` em `linear-gradient`. Visualmente nos screenshots `01`, `06` e `08`, esses textos têm contraste excelente. Apenas os casos **reais** de contraste abaixo do WCAG AA estão listados na seção P1.

---

## 2. Bugs Críticos (P0 — Bloqueantes)

### P0-1 · Impressão / "Salvar PDF" da aba Documentos gera página **100% em branco**
- **Screenshot:** [13-print-documento.png](file:///d:/Projetos/inovare/test-results/screenshots/13-print-documento.png)
- **Arquivo / Linha:** [dashboard-shell.tsx](file:///d:/Projetos/inovare/src/components/layout/dashboard-shell.tsx#L909) e [dashboard-shell.tsx](file:///d:/Projetos/inovare/src/components/layout/dashboard-shell.tsx#L1099-L1113)
- **Causa raiz:** O container principal da interface inteira em `dashboard-shell.tsx:909` possui `className="flex min-h-screen print:hidden"`. Quando o usuário está na aba **Documentos** e clica em **Imprimir / Salvar PDF** (ou no botão **Imprimir** do topo), o React mantém `printMode = null` (então `<PrintViews />` retorna `null`) e o `print:hidden` oculta também `<DocumentsTab />` e sua folha `<article className="print-document-sheet">`. Resultado: PDF completamente vazio (`contrastSampled: 0`).
- **Passos para reproduzir:**
  1. Entrar em `/` → aba **Documentos**.
  2. Selecionar qualquer um dos 4 modelos (ex.: *Termo Aditivo* ou *Termo de Ciência*).
  3. Clicar em **Imprimir / Salvar PDF** (ou acionar `window.print()` / Ctrl+P).
  4. Observar a pré-visualização de impressão completamente branca.
- **Correção recomendada:** Mover `print:hidden` para fora de `<DocumentsTab />` (aplicar apenas na `aside` sidebar, no `header` e nos controles internos não-imprimíveis quando `printMode === null`), ou renderizar o preview da folha ativa dentro da camada imprimível fora do bloco `print:hidden` (e garantir que, quando `printMode !== null`, apenas `<PrintViews />` seja visível).

---

## 3. Correções de UI/UX (P1 — Alta Prioridade)

### P1-1 · Sobreposição física no seletor de mês ("Parâmetros do mês")
- **Screenshots:** [02-dashboard-escala-grid-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/02-dashboard-escala-grid-desktop.png), [04-escala-mapa-alertas-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/04-escala-mapa-alertas-desktop.png)
- **Arquivo:** [month-config-and-generator.tsx](file:///d:/Projetos/inovare/src/components/schedule/month-config-and-generator.tsx#L80-L150)
- **Problema:** Em `1440×900`, o `<input type="month">` (`December 2026` / `January 2027`) somado aos botões `<` e `>` ultrapassa a largura da 1ª coluna (`sm:grid-cols-3` dentro de `xl:col-span-7`) e **cobre o texto `"REGRA APLICADA"`**, deixando visível apenas `"GRA APLICADA"`.
- **Correção recomendada:** Dar `min-w-0` no wrapper flex, usar `xl:grid-cols-[1.4fr_1fr_1fr]` (ou 2 linhas em `lg/xl` menores) e/ou ocultar o `<` `>` excessivamente largo para garantir respiro mínimo de `12px` entre colunas.

### P1-2 · Contraste WCAG AA abaixo de 4,5:1 nos elementos em laranja Inovare
- **Screenshots:** [02-dashboard-escala-grid-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/02-dashboard-escala-grid-desktop.png), [04-escala-mapa-alertas-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/04-escala-mapa-alertas-desktop.png), [05-escala-individual-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/05-escala-individual-desktop.png), [09-documentos-aditivo-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/09-documentos-aditivo-desktop.png)
- **Ocorrências reais medidas (`getComputedStyle`):**
  - Botões **Gerar proposta** e **Aplicar padrão** (texto branco em `#E4770C`, `12px`): razão **3,00:1** (mínimo WCAG AA: `4,5:1`).
  - Cabeçalho de feriado no mapa (`01`, `25` — texto branco em `#E4770C`, `12px`): razão **3,02:1**.
  - Badge `Selecionado` nos cards de modelo em Documentos (`#E4770C` sobre `#FFFFFF`, `10px`): razão **3,02:1**.
  - Célula `0h00` / `14h00` no rodapé do resumo (`#B85A00` sobre `#F1F5F9`): razão **4,26:1**.
  - Badge mobile `Nova Jornada · EC 141/2026` (`11px`): razão **4,46:1**.
  - Subtítulos `text-slate-500` (`#64748B`) sobre `#F4F7FB` (Documentos e rodapés de impressão): razão **4,43:1**.
- **Correção recomendada:** Usar um tom laranja queimado acessível para botões com texto branco e rótulos pequenos (ex.: `#B85A00` ou `#A84F00` — razão ≥ 4,6:1 a 5,3:1 com branco), manter `#E4770C` / `#FE7001` para bordas, barras de destaque e ícones, e escurecer `text-slate-500` para `text-slate-600` em fundos `#F4F7FB`.

### P1-3 · Input `Intervalo` cortado no Quadro de Horários (aba Documentos)
- **Screenshots:** [09-documentos-aditivo-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/09-documentos-aditivo-desktop.png), [21-documentos-mobile.png](file:///d:/Projetos/inovare/test-results/screenshots/21-documentos-mobile.png)
- **Arquivo:** [documents-tab.tsx](file:///d:/Projetos/inovare/src/components/documents/documents-tab.tsx#L1060-L1105)
- **Problema:** Os 4 inputs (`Entrada`, `Intervalo`, `Saída`, `Horas/dia`) dividem espaço igual numa coluna estreita (`xl:col-span-5`), cortando `"Sem intervalo"` como `"Sem intervalc"` no Desktop e `"12:00 às 13:00"` como `"12:00 às"` no Mobile.
- **Correção recomendada:** Alterar a mini-grade para `grid-cols-2 sm:grid-cols-[1fr_1.6fr_1fr_0.9fr]` (no mobile 2×2, no desktop dando mais largura ao campo `Intervalo`).

### P1-4 · Coluna do dia `31` cortada na borda direita em `1440px` + truncamento em `<select>`
- **Screenshots:** [02-dashboard-escala-grid-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/02-dashboard-escala-grid-desktop.png), [04-escala-mapa-alertas-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/04-escala-mapa-alertas-desktop.png)
- **Arquivos:** [month-grid.tsx](file:///d:/Projetos/inovare/src/components/schedule/month-grid.tsx), [month-config-and-generator.tsx](file:///d:/Projetos/inovare/src/components/schedule/month-config-and-generator.tsx)
- **Problema:** No Desktop `1440×900`, apenas 30,5 colunas cabem na grade mensal (o dia `31` aparece cortado como `3`), obrigando scroll horizontal por causa de ~15px. Além disso, os selects exibem rótulos truncados: `"Todos os dias (Seg–Dor"`, `"Comércio (Lei 10.101/2"` e `"Regime comum (EC 141/2026: 4"`.
- **Correção recomendada:** Reduzir `min-w-[30px]` das células do dia para `min-w-[27px]` e a largura da coluna fixa `Funcionário` em ~24px para exibir **todos os 31 dias sem scroll** em `1440px`. Encurtar os rótulos dos `<option>` onde o espaço é estreito (ex.: `"Seg–Dom (Todos)"`, `"Comércio (Lei 10.101)"`).

### P1-5 · Alinhamento quebrado no card `3. Adicional noturno` (aba Cálculos)
- **Screenshot:** [07-calculos-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/07-calculos-desktop.png)
- **Arquivo:** [calculator-tab.tsx](file:///d:/Projetos/inovare/src/components/calculator/calculator-tab.tsx#L362-L422)
- **Problema:** O campo **Divisor** ficou fora do `grid` de 4 colunas, caindo sozinho em uma 2ª linha com grande vazio à direita, quebrando o alinhamento visual com o card `2. Hora extra + reflexo DSR`.
- **Correção recomendada:** Organizar em 2 linhas balanceadas (`grid-cols-1 sm:grid-cols-2` para `Modalidade` + `Divisor`, e `grid-cols-2` para `Adicional (%)` + `Horas relógio`) para ambos os cards terem altura e ritmo visual consistentes.

### P1-6 · Turno noturno exibe `6h00` sem evidenciar a hora noturna reduzida (`6h51`)
- **Screenshot:** [03-escala-setup-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/03-escala-setup-desktop.png)
- **Arquivo:** [shifts-manager.tsx](file:///d:/Projetos/inovare/src/components/schedule/shifts-manager.tsx#L316)
- **Problema:** Na tabela **Turnos cadastrados**, o turno `N · Noite (22:00 – 05:00, 60 min)` mostra apenas `6h00` (`workedMinutes`), sem indicar os `6h51` computados com a redução noturna urbana (`effectiveWorkedMinutes`, conforme o manual).
- **Correção recomendada:** Quando `m.nightReducedMinutes > 0`, exibir `6h00` seguido de um subtítulo compacto `"6h51 reduz."` na mesma célula.

### P1-7 · Label de 2 linhas desalinha o formulário de Funcionários
- **Screenshot:** [03-escala-setup-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/03-escala-setup-desktop.png)
- **Arquivo:** [employees-manager.tsx](file:///d:/Projetos/inovare/src/components/schedule/employees-manager.tsx)
- **Problema:** `"JORNADA CONTRATUAL (H/SEM, OPCIONAL)"` quebra em 2 linhas e empurra visualmente o label em relação a `SALÁRIO MENSAL (R$)`, `TURNO PADRÃO` e `REGIME (MTE 2.141/2026)`.
- **Correção recomendada:** Encurtar para `"Jornada (h/sem)"` com `placeholder="Padrão da lei"` e `title` explicativo.

### P1-8 · Capitalização incorreta na escala impressa (`"Janeiro De 2027"`) e margem apertada
- **Screenshots:** [11-print-mapa-mes.png](file:///d:/Projetos/inovare/test-results/screenshots/11-print-mapa-mes.png), [12-print-escala-individual.png](file:///d:/Projetos/inovare/test-results/screenshots/12-print-escala-individual.png)
- **Arquivo:** [print-views.tsx](file:///d:/Projetos/inovare/src/components/print/print-views.tsx#L277)
- **Problema:** A classe `capitalize` aplicada a `formatYearMonthLabel(yearMonth)` transforma `"janeiro de 2027"` em `"Janeiro De 2027"`. No mapa em paisagem (`11`), o cabeçalho/rodapé ficam muito rentes às bordas da página.
- **Correção recomendada:** Remover `capitalize` da frase de declaração em `print-views.tsx:277` (deixando `"janeiro de 2027"` em português correto) e aplicar `px-2 py-1` ou reforçar margem `@page` em `globals.css`.

### P1-9 · Formatação de datas/horas dependente do locale do SO/navegador (`mm/dd/yyyy`, `AM/PM`)
- **Screenshots:** [03-escala-setup-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/03-escala-setup-desktop.png), [05-escala-individual-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/05-escala-individual-desktop.png), [06-simulador-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/06-simulador-desktop.png), [09-documentos-aditivo-desktop.png](file:///d:/Projetos/inovare/test-results/screenshots/09-documentos-aditivo-desktop.png)
- **Problema:** Inputs nativos `<input type="date">`, `<input type="month">` e `<input type="time">` exibem `12/19/2026`, `January 2027` e `08:00 AM / 05:00 PM` quando o sistema/navegador está em `en-US`, mesmo com `<html lang="pt-BR">`.
- **Correção recomendada:** Para relatórios/inputs críticos do DP, considerar input mascarado `DD/MM/AAAA` ou biblioteca leve de data pt-BR (ou garantir `lang="pt-BR"` nos campos + exibição textual auxiliar em pt-BR, como já foi feito no `Parâmetros do mês`).

---

## 4. Melhorias de Design e Experiência (P2 — Refinamento)

1. **Indicador de scroll horizontal em tabelas no Mobile (`390×844`):** Nas telas [15-escala-grid-mobile.png](file:///d:/Projetos/inovare/test-results/screenshots/15-escala-grid-mobile.png), [17-escala-setup-mobile.png](file:///d:/Projetos/inovare/test-results/screenshots/17-escala-setup-mobile.png) e [19-calculos-mobile.png](file:///d:/Projetos/inovare/test-results/screenshots/19-calculos-mobile.png), as tabelas cortam corretamente dentro de `overflow-x-auto` (sem quebrar o viewport), mas um gradiente sutil na borda direita e/ou dica *"Arraste para o lado →"* deixaria a descoberta imediata.
2. **Proporção da tabela no preview A4 mobile (`21-documentos-mobile.png`):** No celular, a tabela interna do Aditivo comprime o cabeçalho `"Horas/dia"` para `"Horas/d"`. Aplicar `min-w-[540px]` na folha A4 dentro do container `overflow-x-auto` preserva a fidelidade exata do documento.
3. **Máscara monetária e remoção de spinner em Cálculos (`07-calculos-desktop.png`):** O `<input type="number">` de `Salário mensal (R$)` exibe setas verticais e valor cru `3000`. Um campo formatado em `pt-BR` (`3.000,00`) melhora a percepção profissional.
4. **Skeleton / feedback de carregamento ao trocar de empresa ou mês:** Em `dashboard-shell.tsx`, adicionar um estado `isLoadingWorkspace` discreto durante `onLoadWorkspace` evita sensação de clique sem resposta em conexões lentas.
5. **Nota de desenvolvimento sobre o badge `N`:** Nos screenshots (`01`–`21`), o botão flutuante circular `N` no canto inferior esquerdo sobrepõe o telefone do suporte Inovare na sidebar. Trata-se do **indicador de desenvolvimento do Next.js 15** (não aparece em produção com `next start` / Docker). Opcionalmente desabilitar com `devIndicators: false` em `next.config.ts` para demos locais mais limpas.
6. **Nota sobre `03-escala-setup-desktop.png`:** O posicionamento do header/sidebar no meio da captura `fullPage: true` é um artefato conhecido do Chromium ao combinar `position: fixed/sticky` com captura full-page após scroll automático até `#emp-salary` — no uso real no navegador o layout permanece ancorado corretamente.

---

## 5. Checklist de Correção Rápida (Próximo Ciclo)

- [x] **P0:** Corrigir `print:hidden` em [dashboard-shell.tsx](file:///d:/Projetos/inovare/src/components/layout/dashboard-shell.tsx#L909) para que a aba **Documentos** imprima / gere PDF corretamente em vez de página em branco.
- [x] **P1:** Ajustar layout da grade em [month-config-and-generator.tsx](file:///d:/Projetos/inovare/src/components/schedule/month-config-and-generator.tsx) para eliminar sobreposição de `December 2026` sobre `"REGRA APLICADA"` e evitar truncamento dos `<select>`.
- [x] **P1:** Escurecer laranja de fundo com texto branco (`#E4770C` → `#B85A00` / `#A84F00`) em botões primários secundários (`Gerar proposta`, `Aplicar padrão`), badges `Selecionado` e cabeçalhos de feriado no mapa; trocar `text-slate-500` por `text-slate-600` sobre `#F4F7FB`.
- [x] **P1:** Ampliar coluna `Intervalo` no editor de `Quadro de Horários` em [documents-tab.tsx](file:///d:/Projetos/inovare/src/components/documents/documents-tab.tsx#L1060-L1105).
- [x] **P1:** Reduzir `min-w` das células de dia em [month-grid.tsx](file:///d:/Projetos/inovare/src/components/schedule/month-grid.tsx) para caber os 31 dias sem corte em `1440px` *(nota: os 31 dias agora aparecem 100% visíveis; apenas os últimos pixels da coluna `Alertas` usam scroll mínimo em `1440px`)*.
- [x] **P1:** Reorganizar o grid de inputs do card `3. Adicional noturno` em [calculator-tab.tsx](file:///d:/Projetos/inovare/src/components/calculator/calculator-tab.tsx#L362-L422).
- [x] **P1:** Exibir hora noturna reduzida (`6h51 reduz.`) junto a `6h00` na tabela de [shifts-manager.tsx](file:///d:/Projetos/inovare/src/components/schedule/shifts-manager.tsx#L316).
- [x] **P1:** Encurtar label `"Jornada contratual (h/sem, opcional)"` → `"Jornada (h/sem)"` em [employees-manager.tsx](file:///d:/Projetos/inovare/src/components/schedule/employees-manager.tsx).
- [x] **P1:** Remover `capitalize` em [print-views.tsx](file:///d:/Projetos/inovare/src/components/print/print-views.tsx#L277) (`"Janeiro De 2027"` → `"janeiro de 2027"`) e revisar margens laterais do mapa paisagem.
- [x] **P2:** Adicionar dica visual de scroll horizontal no mobile, `min-w-[480px]` na tabela do preview A4 mobile e estado de loading ao trocar empresa/mês *(máscara monetária em Cálculos permanece como evolução futura opcional)*.

---

## 6. Resultado do Ciclo 2 — Pós-Correções (Playwright Re-audit)

- **Nova nota geral de UI/UX:** **9,4 / 10** *(evolução de `8,2` → `9,4`)*
- **Status E2E (`npx playwright test`):** **2/2 Passed (`54,2s`)**
- **TypeScript (`npx tsc --noEmit`):** **0 erros**
- **Vitest (`npm test`):** **16/16 passed**
- **Erros de console / página / rede:** **`0 / 0 / 0`**
- **Overflows horizontais / marca legada:** **`0 / 0`**
- **Violações reais de contraste WCAG AA:** **`0`** em todas as 21 telas *(antes: 6 padrões reais abaixo de 4,5:1)*
- **Impressão de Documentos (`13-print-documento.png`):** **CORRIGIDA** (`contrastSampled: 0` → `17`, folha A4 completa e nítida, sem sidebar/header)
- **Download `.docx`:** **`termo-aditivo-jornada-ana-souza.docx` (`15.395 bytes`, HTTP 200)**
