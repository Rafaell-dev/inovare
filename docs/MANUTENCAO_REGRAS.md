# Guia de Manutenção das Regras Trabalhistas

Este documento mostra **exatamente onde alterar** o sistema caso surjam novas emendas constitucionais, decretos, portarias do MTE ou decisões do STF que modifiquem datas de corte, divisores, limites de jornada, percentuais ou fundamentos legais.

Toda a parametrização mutável está centralizada em um único arquivo puro TypeScript:

> **[src/core/labor-rules/config.ts](file:///d:/Projetos/inovare/src/core/labor-rules/config.ts)**

Os demais módulos (`divisors.ts`, `calculator.ts`, `validator.ts`, `generator.ts`) leem diretamente de `LABOR_CONFIG`, `RULE_SETS` e `LEGAL_BASIS`.

---

## 1. Mapa de Parâmetros (`LABOR_CONFIG`)

| Seção / Chave | Valor Atual | Efeito no Sistema |
| :--- | :--- | :--- |
| `preCutoffEnd` | `"2026-12-15"` | Último dia do período de 44h / divisor 220 |
| `transitionStart` | `"2026-12-16"` | Início da transição de 42h / divisor 210 / 2 folgas |
| `transitionEnd` | `"2027-12-15"` | Último dia da transição de 42h e da janela das 8h24 |
| `finalStart` | `"2027-12-16"` | Início do regime definitivo de 40h / divisor 200 |
| `autoWeekPreCutoffEnd` | `"2026-12-07"` | Última segunda-feira avaliada como 44h no modo `AUTO` |
| `autoWeekTransitionStart` | `"2026-12-14"` | Primeira segunda-feira avaliada como 42h no modo `AUTO` |
| `autoWeekFinalStart` | `"2027-12-13"` | Primeira segunda-feira avaliada como 40h no modo `AUTO` |
| `telemarketingCut1` | `"2027-12-16"` | Corte do telemarketing para 34h/sem e 6h48/dia |
| `telemarketingCut2` | `"2028-12-16"` | Corte do telemarketing para 30h/sem e 6h00/dia |
| `divisors` | `220 / 210 / 200` | Divisor mensal padrão por período (`PRE_2026`, `TRANSITION_42`, `FINAL_40`) |
| `weeklyLimitsHours` | `44 / 42 / 40` | Limite semanal padrão por período |
| `dailyLimits.standardMinutes` | `480` (`8h`) | Limite diário ordinário |
| `dailyLimits.limit8h24Minutes` | `504` (`8h24`) | Limite diário especial permitido na transição 42h |
| `dailyLimits.absoluteMaxMinutes` | `600` (`10h`) | Teto diário com horas extras (CLT art. 59) |
| `dailyLimits.escala12x36Minutes` | `720` (`12h`) | Duração padrão do plantão 12×36 |
| `interjornada.minMinutes` | `660` (`11h`) | Descanso mínimo entre jornadas consecutivas |
| `interjornada.withRestMinutes` | `2100` (`35h`) | Descanso mínimo com 1 folga semanal (`11h + 24h`) |
| `maxConsecutiveWorkDays` | `6` | Máximo de dias consecutivos antes do alerta OJ 410 |
| `sundayRest.womanEveryWeeks` | `2` | Frequência mínima de domingo para mulheres (CLT art. 386) |
| `sundayRest.commerceEveryWeeks` | `3` | Frequência mínima de domingo no comércio (Lei 10.101/2000) |
| `nightShift.URBANO` | `22h–05h`, fator `60/52.5`, `20%` | Regras da hora noturna reduzida urbana |
| `nightShift.RURAL_LAVOURA` | `21h–05h`, fator `1`, `25%` | Regras rurais — lavoura |
| `nightShift.RURAL_PECUARIA` | `20h–04h`, fator `1`, `25%` | Regras rurais — pecuária |
| `dsrReflexFactor` | `1 / 6` | Reflexo estimado de horas extras e noturno no DSR |

---

## 2. Atualizando Textos Legais (`LEGAL_BASIS` e `RULE_SETS`)

No mesmo arquivo [config.ts](file:///d:/Projetos/inovare/src/core/labor-rules/config.ts):

- **`LEGAL_BASIS`**: concentra as citações exibidas automaticamente nos alertas da aba **Escala**, no **Simulador** e nos cards da aba **Mudanças**. Ao sair nova portaria ou retificação, basta atualizar a string da chave correspondente (`LIMIT_8H24`, `DIVISOR`, `TELEMARKETING`, `WEEKLY_REST`, etc.).
- **`RULE_SETS`**: contém o `label` exibido nos badges da interface e o `minWeeklyRestDays` (`1` ou `2`) de cada fase.

---

## 3. Feriados Nacionais (`src/core/labor-rules/holidays.ts`)

Feriados fixos (01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12) e móveis (Sexta-feira Santa e Corpus Christi via cálculo de Páscoa) ficam em `src/core/labor-rules/holidays.ts`. Se um novo feriado nacional for criado por lei, adicione-o em `getNationalHolidaysForYear()`. Feriados estaduais/municipais não exigem código — o usuário os ativa clicando no número do dia no mapa.

---

## 4. Textos Jurídicos dos Documentos (`src/core/documents/templates.ts`)

Se uma mudança legal exigir ajustar a redação de cláusulas dos 4 modelos `.docx`, edite apenas `src/core/documents/templates.ts`. Tanto o **Preview A4** na tela quanto o arquivo **`.docx` exportado** consomem a mesma estrutura (`RenderedDocument`), garantindo 100% de fidelidade entre ambos.

---

## 5. Checklist Após Qualquer Alteração

1. Atualize os parâmetros em `src/core/labor-rules/config.ts` (e, se aplicável, `holidays.ts` / `templates.ts`).
2. Atualize os casos afetados em [labor-rules.test.ts](file:///d:/Projetos/inovare/src/core/labor-rules/__tests__/labor-rules.test.ts).
3. Execute as verificações obrigatórias:
   ```bash
   npm test
   npx tsc --noEmit
   npm run build
   ```
4. Se os textos/telas mudaram para o usuário final, regenere os prints e o manual em PDF:
   ```bash
   npm run docs:capture
   npm run docs:manual
   ```
