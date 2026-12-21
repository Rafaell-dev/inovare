import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOTS_DIR = path.resolve("docs/assets/screenshots");
const OUTPUT_PDF = path.resolve("docs/MANUAL_NOVA_JORNADA_INOVARE.pdf");

function toDataUri(filePath: string, mime: string): string {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

function img(filename: string): string {
  return toDataUri(path.join(SCREENSHOTS_DIR, filename), "image/png");
}

function buildHtml(): string {
  const logoLight = toDataUri(
    path.resolve("public/images/logo-inovare-light.svg"),
    "image/svg+xml"
  );
  const logoDark = toDataUri(
    path.resolve("public/images/logo-inovare-dark.svg"),
    "image/svg+xml"
  );

  const s01 = img("01-login.png");
  const s02 = img("02-empresas-turnos.png");
  const s03 = img("03-funcionarios.png");
  const s04 = img("04-mapa-escala.png");
  const s05 = img("05-resumo-alertas.png");
  const s06 = img("06-escala-individual.png");
  const s06b = img("06b-preview-impressao.png");
  const s07 = img("07-simulador.png");
  const s08 = img("08-calculos.png");
  const s09 = img("09-mudancas-lei.png");
  const s10 = img("10-documentos.png");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Manual do Usuário — Sistema Nova Jornada | Inovare Contabilidade</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Raleway:wght@600;700;800&display=swap');

  :root {
    --navy: #0D3B77;
    --deep: #092243;
    --orange: #E4770C;
    --orange-dark: #B85A00;
    --flare: #FE7001;
    --ice: #F4F7FB;
    --slate: #4C5E76;
    --border: #DCE4EE;
    --text: #1E293B;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  @page {
    size: A4 portrait;
    margin: 16mm 14mm 16mm 14mm;
    @top-left {
      content: "INOVARE CONTABILIDADE · Sistema Nova Jornada (EC 141/2026)";
      font-family: 'Inter', sans-serif;
      font-size: 7pt;
      color: #64748B;
      border-bottom: 0.5pt solid #E2E8F0;
      padding-bottom: 2mm;
      margin-bottom: 4mm;
    }
    @top-right {
      content: "Manual do Usuário";
      font-family: 'Inter', sans-serif;
      font-size: 7pt;
      color: #0D3B77;
      font-weight: 700;
      border-bottom: 0.5pt solid #E2E8F0;
      padding-bottom: 2mm;
      margin-bottom: 4mm;
    }
    @bottom-left {
      content: "www.inovaregaranhuns.com.br · inovare@inovaregaranhuns.com.br";
      font-family: 'Inter', sans-serif;
      font-size: 7pt;
      color: #64748B;
      border-top: 0.5pt solid #E2E8F0;
      padding-top: 2mm;
    }
    @bottom-right {
      content: "Página " counter(page) " de " counter(pages);
      font-family: 'Inter', sans-serif;
      font-size: 7pt;
      color: #0D3B77;
      font-weight: 600;
      border-top: 0.5pt solid #E2E8F0;
      padding-top: 2mm;
    }
  }

  @page :first {
    margin: 0;
    @top-left { content: none; border: none; }
    @top-right { content: none; border: none; }
    @bottom-left { content: none; border: none; }
    @bottom-right { content: none; border: none; }
  }

  body {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: var(--text);
    font-size: 9.5pt;
    line-height: 1.55;
    background: #FFFFFF;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  h1, h2, h3, h4 {
    font-family: 'Raleway', 'Inter', sans-serif;
    color: var(--deep);
  }

  /* ===== CAPA ===== */
  .cover {
    width: 210mm;
    height: 297mm;
    background: linear-gradient(155deg, #0D3B77 0%, #092243 68%, #071932 100%);
    color: #FFFFFF;
    padding: 26mm 22mm 20mm 22mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
    overflow: hidden;
    page-break-after: always;
  }

  .cover::before {
    content: "";
    position: absolute;
    right: -60mm;
    top: -40mm;
    width: 170mm;
    height: 170mm;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(254,112,1,0.22) 0%, rgba(254,112,1,0) 70%);
  }

  .cover::after {
    content: "";
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    height: 5mm;
    background: linear-gradient(90deg, #E4770C 0%, #FE7001 55%, #0D3B77 100%);
  }

  .cover-top {
    position: relative;
    z-index: 2;
  }

  .cover-logo {
    height: 15mm;
    width: auto;
    margin-bottom: 8mm;
  }

  .cover-pill {
    display: inline-block;
    border: 1px solid rgba(254, 112, 1, 0.55);
    background: rgba(254, 112, 1, 0.14);
    color: #FFD2A6;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 2.2mm 4.5mm;
    border-radius: 999px;
  }

  .cover-main {
    position: relative;
    z-index: 2;
    margin: 18mm 0;
  }

  .cover-accent-bar {
    width: 24mm;
    height: 2mm;
    background: var(--flare);
    border-radius: 999px;
    margin-bottom: 7mm;
  }

  .cover-title {
    color: #FFFFFF;
    font-size: 31pt;
    font-weight: 800;
    line-height: 1.12;
    margin-bottom: 5mm;
  }

  .cover-title span {
    color: #FF8C2B;
  }

  .cover-subtitle {
    color: rgba(255, 255, 255, 0.86);
    font-size: 12.5pt;
    line-height: 1.5;
    max-width: 150mm;
  }

  .cover-badges {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4mm;
    margin-top: 12mm;
  }

  .cover-stat {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 3mm;
    padding: 4.5mm;
  }

  .cover-stat .big {
    font-family: 'Raleway', sans-serif;
    font-size: 18pt;
    font-weight: 800;
    color: #FFB067;
    line-height: 1.1;
  }

  .cover-stat .lbl {
    font-size: 8pt;
    color: rgba(255,255,255,0.8);
    margin-top: 1.2mm;
  }

  .cover-footer {
    position: relative;
    z-index: 2;
    border-top: 1px solid rgba(255, 255, 255, 0.18);
    padding-top: 6mm;
    font-size: 8.5pt;
    color: rgba(255, 255, 255, 0.82);
    display: flex;
    justify-content: space-between;
    gap: 8mm;
  }

  .cover-footer strong {
    color: #FFFFFF;
    display: block;
    font-size: 9.5pt;
    margin-bottom: 1mm;
  }

  /* ===== SEÇÕES ===== */
  .page-break {
    page-break-before: always;
  }

  .section-kicker {
    display: inline-block;
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--orange-dark);
    background: #FFF4E8;
    border: 1px solid #F7CFA4;
    padding: 1mm 3mm;
    border-radius: 999px;
    margin-bottom: 2.5mm;
  }

  h2.section-title {
    font-size: 18.5pt;
    font-weight: 800;
    color: var(--navy);
    line-height: 1.18;
    margin-bottom: 2.5mm;
    border-bottom: 2.5px solid var(--orange);
    padding-bottom: 2.5mm;
  }

  .step-block {
    break-inside: avoid;
    margin-bottom: 2mm;
  }

  h3.step-title {
    font-size: 12.5pt;
    font-weight: 700;
    color: var(--navy);
    margin-top: 4.5mm;
    margin-bottom: 2mm;
    display: flex;
    align-items: center;
    gap: 2.5mm;
    break-after: avoid;
  }

  .step-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 6.5mm;
    height: 6.5mm;
    border-radius: 50%;
    background: var(--orange-dark);
    color: #FFFFFF;
    font-size: 8.5pt;
    font-weight: 800;
    flex-shrink: 0;
  }

  p {
    margin-bottom: 2.8mm;
  }

  ul, ol {
    margin: 2mm 0 3.5mm 5mm;
  }

  li {
    margin-bottom: 1.4mm;
  }

  /* ===== SUMÁRIO ===== */
  .toc-grid {
    display: flex;
    flex-direction: column;
    gap: 3mm;
    margin-top: 5mm;
  }

  .toc-item {
    display: flex;
    align-items: flex-start;
    gap: 4mm;
    padding: 3.5mm 4.5mm;
    border: 1px solid var(--border);
    border-left: 3.5px solid var(--navy);
    border-radius: 2.5mm;
    background: var(--ice);
    text-decoration: none;
    color: inherit;
    break-inside: avoid;
  }

  .toc-num {
    font-family: 'Raleway', sans-serif;
    font-size: 14pt;
    font-weight: 800;
    color: var(--orange-dark);
    min-width: 9mm;
    line-height: 1.1;
  }

  .toc-body strong {
    display: block;
    font-size: 10.5pt;
    color: var(--deep);
  }

  .toc-body span {
    font-size: 8.5pt;
    color: var(--slate);
  }

  /* ===== CALLOUTS ===== */
  .callout {
    border-radius: 2.5mm;
    padding: 3.5mm 4.5mm;
    margin: 3.5mm 0;
    border-left: 3.5px solid var(--navy);
    background: var(--ice);
    break-inside: avoid;
  }

  .callout.warn {
    border-left-color: var(--orange-dark);
    background: #FFF7EE;
  }

  .callout.ok {
    border-left-color: #059669;
    background: #ECFDF5;
  }

  .callout-title {
    font-weight: 700;
    font-size: 9pt;
    color: var(--deep);
    margin-bottom: 1mm;
  }

  /* ===== FIGURAS / PRINTS ===== */
  figure.shot {
    margin: 3.5mm 0 4.5mm 0;
    border: 1px solid var(--border);
    border-radius: 3mm;
    overflow: hidden;
    background: #FFFFFF;
    box-shadow: 0 2px 10px rgba(9, 34, 67, 0.06);
    break-inside: avoid;
  }

  figure.shot img {
    display: block;
    width: 100%;
    height: auto;
  }

  figure.shot.portrait-shot img {
    max-height: 165mm;
    object-fit: contain;
    background: #F8FAFC;
    padding: 2mm;
  }

  figure.shot figcaption {
    background: var(--ice);
    border-top: 1px solid var(--border);
    padding: 2mm 3.5mm;
    font-size: 8pt;
    color: var(--slate);
    font-weight: 500;
  }

  figure.shot figcaption strong {
    color: var(--navy);
  }

  /* ===== TABELAS ===== */
  table.data {
    width: 100%;
    border-collapse: collapse;
    margin: 3mm 0 4.5mm 0;
    font-size: 8.5pt;
    break-inside: avoid;
  }

  table.data th {
    background: var(--navy);
    color: #FFFFFF;
    text-align: left;
    padding: 2.3mm 3mm;
    font-weight: 700;
    border-bottom: 2px solid var(--orange);
  }

  table.data td {
    padding: 2.1mm 3mm;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }

  table.data tr:nth-child(even) td {
    background: #F8FAFC;
  }

  /* ===== TIMELINE ===== */
  .timeline {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 3.5mm;
    margin: 4mm 0 5mm 0;
    break-inside: avoid;
  }

  .tl-card {
    border: 1.5px solid var(--border);
    border-radius: 2.5mm;
    padding: 2.6mm 3.2mm;
    background: #FFFFFF;
  }

  .tl-card.active {
    border-color: var(--orange);
    background: #FFF9F2;
  }

  .tl-card.final {
    border-color: var(--navy);
    background: #F2F7FD;
  }

  .tl-period {
    font-size: 7pt;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--slate);
    margin-bottom: 1mm;
  }

  .tl-hours {
    font-family: 'Raleway', sans-serif;
    font-size: 17pt;
    font-weight: 800;
    color: var(--navy);
    line-height: 1.05;
  }

  .tl-card.active .tl-hours {
    color: var(--orange-dark);
  }

  .tl-meta {
    margin-top: 1.2mm;
    font-size: 7.4pt;
    line-height: 1.35;
    color: var(--text);
  }

  /* ===== CARDS DE REGRAS ===== */
  .rule-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 2mm;
    margin: 2mm 0 0 0;
  }

  .rule-card {
    border: 1px solid var(--border);
    border-top: 2.5px solid var(--navy);
    border-radius: 2mm;
    padding: 1.9mm 2.6mm;
    background: #FFFFFF;
    break-inside: avoid;
  }

  .rule-card.orange {
    border-top-color: var(--orange-dark);
  }

  .rule-card h4 {
    font-size: 8.8pt;
    color: var(--navy);
    margin-bottom: 0.5mm;
  }

  .rule-card p {
    font-size: 7.4pt;
    line-height: 1.32;
    margin-bottom: 0.8mm;
  }

  .rule-card .legal {
    font-size: 6.6pt;
    color: var(--slate);
    background: var(--ice);
    padding: 0.8mm 1.5mm;
    border-radius: 1.2mm;
  }

  /* ===== FAQ ===== */
  .faq-item {
    border: 1px solid var(--border);
    border-radius: 2.5mm;
    padding: 2.4mm 3.6mm;
    margin-bottom: 2mm;
    background: #FFFFFF;
    break-inside: avoid;
  }

  .faq-q {
    font-family: 'Raleway', sans-serif;
    font-size: 9.4pt;
    font-weight: 700;
    color: var(--navy);
    margin-bottom: 0.7mm;
  }

  .faq-a {
    font-size: 8.2pt;
    color: var(--text);
    line-height: 1.45;
    margin-bottom: 0;
  }

  .inline-logo {
    height: 7mm;
    width: auto;
    vertical-align: middle;
  }
</style>
</head>
<body>

<!-- ==================== CAPA ==================== -->
<section class="cover" id="sec-1">
  <div class="cover-top">
    <img src="${logoLight}" alt="Inovare Contabilidade" class="cover-logo" />
    <br />
    <span class="cover-pill">Manual Oficial do Usuário · Edição Atualizada</span>
  </div>

  <div class="cover-main">
    <div class="cover-accent-bar"></div>
    <h1 class="cover-title">Sistema <span>Nova Jornada</span>:<br />Guia Passo a Passo</h1>
    <p class="cover-subtitle">
      Como cadastrar empresas, turnos e equipes, gerar escalas automáticas dentro da nova lei, conferir alertas e custos extras, imprimir folhas de assinatura e emitir documentos trabalhistas personalizados.
    </p>

    <div class="cover-badges">
      <div class="cover-stat">
        <div class="big">44h → 42h → 40h</div>
        <div class="lbl">Transição automática com divisores 220, 210 e 200</div>
      </div>
      <div class="cover-stat">
        <div class="big">2 Folgas</div>
        <div class="lbl">Verificação automática por semana, domingo e interjornada</div>
      </div>
      <div class="cover-stat">
        <div class="big">4 Modelos</div>
        <div class="lbl">Aditivo, Compensação, Comunicado e Termo em DOCX/PDF</div>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <div>
      <strong>Inovare Contabilidade e Consultoria</strong>
      R. Gen. Manoel Rabêlo, 66 - A, Heliópolis · Garanhuns/PE · CEP 55.298-030<br />
      CNPJ 53.712.075/0001-61 · inovare@inovaregaranhuns.com.br
    </div>
    <div style="text-align:right;">
      <strong>Vigência das normas aplicadas</strong>
      EC 141/2026 · Decreto 13.173/2026<br />
      Portarias MTE 2.041 e 2.141/2026 · ADIs 8.041/8.042
    </div>
  </div>
</section>

<!-- ==================== SUMÁRIO ==================== -->
<section id="sec-2">
  <span class="section-kicker">Navegação</span>
  <h2 class="section-title">Sumário do Manual</h2>
  <p>Este guia foi preparado em linguagem simples e direta para empresários, gestores e equipes de Departamento Pessoal clientes da <strong>Inovare Contabilidade</strong>. Clique em qualquer tópico abaixo para ir direto à seção desejada.</p>

  <div class="toc-grid">
    <a class="toc-item" href="#sec-3">
      <div class="toc-num">01</div>
      <div class="toc-body">
        <strong>Visão Geral e Acesso à Plataforma</strong>
        <span>Como fazer login, visualizar a senha, gerenciar várias empresas, enviar logomarca própria e exportar backup JSON.</span>
      </div>
    </a>
    <a class="toc-item" href="#sec-4">
      <div class="toc-num">02</div>
      <div class="toc-body">
        <strong>Passo a Passo Ilustrado do Sistema</strong>
        <span>Turnos (inclusive noturno), cadastro de funcionários e regimes, proposta automática, ajustes manuais, alertas e custos com DSR, impressão, simulador, cálculos e gerador dinâmico de documentos.</span>
      </div>
    </a>
    <a class="toc-item" href="#sec-5">
      <div class="toc-num">03</div>
      <div class="toc-body">
        <strong>Guia Didático das Regras Trabalhistas</strong>
        <span>Linha do tempo 44h → 42h → 40h, exemplos numéricos reais, 2 folgas semanais, limite de 6 dias seguidos, domingo da mulher e do comércio, interjornada 11h/35h e exceções da Portaria MTE 2.141/2026.</span>
      </div>
    </a>
    <a class="toc-item" href="#sec-6">
      <div class="toc-num">04</div>
      <div class="toc-body">
        <strong>Perguntas Frequentes (FAQ)</strong>
        <span>Respostas rápidas para dúvidas comuns do dia a dia do escritório e das empresas clientes.</span>
      </div>
    </a>
  </div>

  <div class="callout" style="margin-top:8mm;">
    <div class="callout-title">As 5 áreas principais do menu lateral</div>
    <ul>
      <li><strong>Escala da Equipe:</strong> coração do sistema — empresas, turnos, funcionários, mapa mensal, alertas e impressão.</li>
      <li><strong>Simulador:</strong> teste escalas de 2 semanas antes de implantar na operação real.</li>
      <li><strong>Cálculos:</strong> descubra o valor da hora nos divisores 220, 210 e 200, hora extra e adicional noturno.</li>
      <li><strong>Mudanças:</strong> resumo visual com a base legal exata de cada regra.</li>
      <li><strong>Documentos:</strong> geração automática dos 4 documentos trabalhistas em Word editável (<code>.docx</code>) e PDF.</li>
    </ul>
  </div>

  <div class="callout ok">
    <div class="callout-title">Dados salvos na nuvem com segurança</div>
    Diferente de planilhas ou arquivos HTML antigos, todos os cadastros, escalas e configurações ficam salvos no banco de dados PostgreSQL isolados por conta de usuário — você pode acessar de qualquer computador com seu e-mail e senha.
  </div>
</section>

<!-- ==================== VISÃO GERAL E ACESSO ==================== -->
<section class="page-break" id="sec-3">
  <span class="section-kicker">Seção 01</span>
  <h2 class="section-title">Visão Geral e Acesso</h2>

  <p>Ao abrir o sistema no navegador, você verá a tela de login institucional da <img src="${logoDark}" alt="Inovare" class="inline-logo" style="height:4.2mm; margin:0 1mm;" />. Digite seu e-mail e senha cadastrados para acessar o painel completo.</p>

  <figure class="shot">
    <img src="${s01}" alt="Tela de Login Inovare" />
    <figcaption><strong>Figura 1 — Tela de Login.</strong> Use o ícone de olho no campo Senha para conferir o que foi digitado antes de entrar. Novos usuários podem clicar em “Criar conta”.</figcaption>
  </figure>

  <h3 class="step-title"><span class="step-num">A</span> Múltiplas empresas e dados institucionais</h3>
  <p>Na parte superior da aba <strong>Escala da Equipe</strong>, a barra de empresas permite controlar quantos CNPJs você precisar dentro do mesmo login. Cada empresa possui seus próprios turnos, funcionários, escalas, parâmetros de cálculo e logomarca:</p>
  <ul>
    <li><strong>Nova empresa:</strong> cria um novo cadastro (razão social, CNPJ, endereço, cidade/UF, representante legal e atividade principal: <em>Geral</em> ou <em>Comércio</em>).</li>
    <li><strong>Editar dados:</strong> atualize as informações que saem automaticamente nas escalas impressas e nos documentos Word/PDF. Você também pode enviar uma <strong>logomarca própria</strong> (PNG, JPG, WebP ou SVG até 500 KB).</li>
    <li><strong>Exportar / Importar JSON:</strong> gera uma cópia de segurança completa da empresa aberta — ótimo hábito mensal após fechar cada escala.</li>
    <li><strong>Limpar mês:</strong> remove apenas as marcações do mês selecionado, mantendo turnos e funcionários intactos.</li>
  </ul>

  <div class="callout warn">
    <div class="callout-title">Atenção ao campo “Atividade principal”</div>
    Escolher <strong>Comércio</strong> ativa automaticamente a regra da <strong>Lei 10.101/2000</strong> (folga no domingo ao menos uma vez a cada 3 semanas). Para indústria, serviços e escritórios em geral, mantenha <strong>Atividade Geral</strong>.
  </div>
</section>

<!-- ==================== PASSO A PASSO ILUSTRADO ==================== -->
<section class="page-break" id="sec-4">
  <span class="section-kicker">Seção 02</span>
  <h2 class="section-title">Passo a Passo Ilustrado</h2>
  <p>Acompanhe abaixo o fluxo completo usando o exemplo fictício <strong>Comércio Modelo Ltda</strong> (competência <strong>janeiro de 2027</strong>, já na fase de 42 horas semanais).</p>

  <h3 class="step-title"><span class="step-num">1</span> Cadastre os turnos (incluindo turno noturno)</h3>
  <p>Comece sempre pelos turnos na sub-aba <strong>Turnos e funcionários</strong>. A sigla (1 ou 2 letras) é o que aparece no mapa mensal. Informe entrada, saída e intervalo em minutos — o sistema calcula na hora a carga líquida do dia.</p>
  <ul>
    <li><strong>Turno que passa da meia-noite:</strong> cadastre normalmente (ex.: <code>22:00</code> às <code>05:00</code>, com <code>60</code> min de intervalo). O sistema conta a jornada no dia em que ela começa, exibe o selo <em>Cruza meia-noite</em> e já mostra a equivalência da <strong>hora noturna reduzida urbana (<code>6h51 reduz.</code>)</strong>.</li>
  </ul>

  <figure class="shot">
    <img src="${s02}" alt="Cadastro de Empresas e Turnos" />
    <figcaption><strong>Figura 2 — Barra da empresa e cadastro de turnos.</strong> Observe o turno <strong>N · Noite (22:00 – 05:00)</strong> destacando automaticamente <strong>6h00</strong> de relógio e <strong>6h51 reduz.</strong> pela regra urbana (52min30s).</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">2</span> Cadastre os funcionários e escolha o regime correto</h3>
  <p>Ainda em <strong>Turnos e funcionários</strong>, cadastre cada colaborador com nome, CPF, cargo, admissão, salário mensal, turno padrão, marcação <strong>Mulher</strong> (CLT art. 386) e o <strong>Regime</strong> previsto na Portaria MTE 2.141/2026:</p>

  <figure class="shot">
    <img src="${s03}" alt="Cadastro de Funcionários" />
    <figcaption><strong>Figura 3 — Equipe exemplo com os principais regimes.</strong> Mariana (Comum · Mulher), Rafael (Comum), Juliana (12×36) e Lucas (Telemarketing · 36h/sem).</figcaption>
  </figure>

  <table class="data">
    <thead>
      <tr>
        <th style="width:24%;">Regime</th>
        <th>Quando usar / Regra aplicada</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Comum</strong></td>
        <td>Regra geral da EC 141/2026: 44h até 15/12/2026, 42h a partir de 16/12/2026 e 40h a partir de 16/12/2027, com 2 folgas semanais.</td>
      </tr>
      <tr>
        <td><strong>Escala 12×36</strong></td>
        <td>Plantões de 12h seguidos de 36h de descanso (CLT art. 59-A). Alternância verificada automaticamente.</td>
      </tr>
      <tr>
        <td><strong>Telemarketing</strong></td>
        <td>NR-17 / Portaria MTE 2.141: 36h/sem (até 7h12/dia), reduzindo para 34h em 16/12/2027 e 30h em 16/12/2028.</td>
      </tr>
      <tr>
        <td><strong>Jornada Especial</strong></td>
        <td>Categorias com lei própria (telefonistas, bancários, radialistas, jornalistas etc.) conferidas pela média mensal.</td>
      </tr>
      <tr>
        <td><strong>Fora da Base</strong></td>
        <td>Cargos de gestão, externos sem controle ou trabalho remoto de longa distância (CLT art. 62 / Portaria 2.141).</td>
      </tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">3</span> Gere a proposta automática e ajuste o mapa do mês</h3>
  <p>Na sub-aba <strong>Escala do mês</strong>, escolha o mês de referência e mantenha a regra em <strong>Automática pela data</strong>. Marque apenas as opções que a empresa possui por escrito (8h24/dia, acordo de compensação ou convenção que permite espalhar folgas no mês).</p>
  <p>Depois, no quadro <strong>Gerar proposta de escala</strong>, escolha os dias de funcionamento da empresa e clique em <strong>Gerar proposta</strong>. O sistema preenche o mês inteiro respeitando folgas semanais, feriados (marcados como <code>FR</code>), limite de 6 dias seguidos, revezamento de domingos e alternância 12×36.</p>
  <p>Para ajustes manuais, escolha uma opção na barra superior (<strong>turno</strong>, <code>F</code> Folga, <code>FR</code> Feriado, <code>FÉ</code> Férias, <code>AF</code> Afastamento ou <strong>Apagar</strong>) e clique nas células dos dias. Clicar no <strong>número do dia</strong> no cabeçalho marca ou desmarca feriados municipais/estaduais.</p>

  <figure class="shot">
    <img src="${s04}" alt="Mapa da Escala do Mês" />
    <figcaption><strong>Figura 4 — Mapa da escala mensal (janeiro de 2027).</strong> Todos os 31 dias ficam visíveis em tela ampla. Feriados nacionais aparecem destacados em laranja no cabeçalho (ex.: 01/01 — Confraternização Universal).</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">4</span> Leia os alertas em tempo real e o custo com DSR</h3>
  <p>Abaixo do mapa, o quadro <strong>Resumo da equipe no mês</strong> totaliza horas trabalhadas, folgas, horas a mais, horas noturnas, estimativa de custo extra (já somando o <strong>reflexo no DSR de 1/6</strong>) e pontos de atenção.</p>

  <figure class="shot">
    <img src="${s05}" alt="Resumo da Equipe e Alertas" />
    <figcaption><strong>Figura 5 — Exemplo proposital de alerta real.</strong> Mariana Costa trabalhou de 01/01 a 10/01 sem folga, disparando <strong>3 irregularidades</strong>, <strong>1 atenção</strong> e estimativa imediata de <strong>R$ 280,00</strong> (14h extras a 50% + DSR 1/6 no divisor 210).</figcaption>
  </figure>

  <div class="callout ok">
    <div class="callout-title">Dica prática: FR (Feriado) ≠ F (Folga semanal)</div>
    Use <strong>FR</strong> quando o feriado cai em um dia em que a pessoa trabalharia e foi dispensada: ele <strong>não conta</strong> como folga semanal obrigatória. Se o feriado já coincidir com a folga regular dela, marque <strong>F</strong>.
  </div>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">5</span> Escala individual e impressão para mural e assinatura</h3>
  <p>Clicando no nome de qualquer colaborador (ou na sub-aba <strong>Escala por funcionário</strong>), você abre o detalhamento completo com cada alerta explicado, <strong>datas exatas</strong> e <strong>base legal</strong>. Aqui também é possível sobrescrever entrada, saída ou intervalo de um único dia sem alterar o turno padrão.</p>

  <figure class="shot">
    <img src="${s06}" alt="Escala Individual por Funcionário" />
    <figcaption><strong>Figura 6 — Visão individual de Mariana Costa.</strong> Os cards exibem exatamente por que a escala está fora da regra (folga semanal, limite de 42h, >6 dias seguidos e folga dominical da mulher).</figcaption>
  </figure>

  <p>Há 3 formas de impressão (ou salvar em PDF direto pelo navegador):</p>
  <ul>
    <li><strong>Imprimir mapa do mês:</strong> a equipe inteira em uma única página A4 paisagem, ideal para afixar no mural.</li>
    <li><strong>Escala individual de todos:</strong> gera 1 página A4 retrato por funcionário, pronta para colher assinaturas.</li>
    <li><strong>Imprimir escala deste funcionário:</strong> imprime somente a folha do colaborador selecionado.</li>
  </ul>

  <figure class="shot portrait-shot">
    <img src="${s06b}" alt="Preview de Impressão A4" />
    <figcaption><strong>Figura 7 — Folha individual pronta para impressão/PDF.</strong> Traz o cabeçalho institucional Inovare (ou a logomarca da empresa cliente), todos os dias do mês e os campos de assinatura do colaborador, empresa e data.</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">6</span> Simulador de escala (2 semanas)</h3>
  <p>Antes de mudar toda a equipe, use o <strong>Simulador</strong> para testar uma escala em 14 dias. Escolha um dos 6 modelos prontos (<code>6×1 · 44h</code>, <code>5×2 · 8h24</code>, <code>5×2 · 8h</code>, <code>6×1 · 7h20</code>, <code>12×36</code> ou <code>Noturno 5×2</code>) ou edite os horários dia a dia. O diagnóstico legal e a projeção mensal de custo atualizam instantaneamente.</p>

  <figure class="shot">
    <img src="${s07}" alt="Simulador de Escala de 2 semanas" />
    <figcaption><strong>Figura 8 — Simulador de 2 semanas.</strong> Exemplo usando o modelo <strong>5×2 · 8h24</strong> na regra de 42h (16/12/2026), com conformidade 100% e zero custo extra.</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">7</span> Aba de Cálculos (valor da hora, hora extra e noturno)</h3>
  <p>Informe qualquer salário mensal para comparar o valor da hora antes e depois da mudança de jornada (divisores <strong>220</strong>, <strong>210</strong> e <strong>200</strong> — ou um divisor menor opcional). Os percentuais de hora extra e adicional noturno salvos nesta aba alimentam automaticamente o cálculo de custo da escala do mês.</p>

  <figure class="shot">
    <img src="${s08}" alt="Aba de Cálculos" />
    <figcaption><strong>Figura 9 — Aba Cálculos (exemplo R$ 3.000,00).</strong> A hora normal sobe de <strong>R$ 13,64</strong> (÷220) para <strong>R$ 14,29</strong> (÷210) e <strong>R$ 15,00</strong> (÷200), sem reduzir o salário mensal.</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">8</span> Aba de Mudanças na Lei</h3>
  <p>Um guia rápido e visual para apresentar ao dono da empresa ou ao RH o que muda em cada etapa, com todas as citações legais oficiais prontas para consulta.</p>

  <figure class="shot">
    <img src="${s09}" alt="Aba Mudanças na Lei" />
    <figcaption><strong>Figura 10 — Aba Mudanças.</strong> Linha do tempo 44h → 42h → 40h e cards explicativos com a base legal de cada regra trabalhista.</figcaption>
  </figure>

  <div class="page-break"></div>

  <h3 class="step-title"><span class="step-num">9</span> Gerador Dinâmico de Documentos (DOCX e PDF)</h3>
  <p>Na aba <strong>Documentos</strong>, os dados da empresa e do colaborador vêm preenchidos automaticamente do banco de dados (incluindo salário por extenso e tabela de horários do turno padrão). Você pode usar a logo padrão da Inovare ou <strong>enviar a logomarca da própria empresa</strong>. Os quadros de “Orientações práticas para o DP” <strong>nunca saem</strong> no PDF nem no <code>.docx</code> final.</p>

  <figure class="shot">
    <img src="${s10}" alt="Gerador Dinâmico de Documentos" />
    <figcaption><strong>Figura 11 — Central de Documentos Trabalhistas.</strong> Painel esquerdo com upload de logomarca, seleção de colaborador e switches de cláusulas condicionais <code>(OPÇÃO)</code>; painel direito com preview A4 fiel e botões para imprimir/PDF ou baixar <code>.docx</code> editável.</figcaption>
  </figure>

  <table class="data">
    <thead>
      <tr>
        <th style="width:26%;">Modelo</th>
        <th>Finalidade e quando ativar cláusulas condicionais</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>1. Termo Aditivo</strong></td>
        <td>Formaliza a nova jornada e escala individual. Ative <em>Escala em revezamento</em> se houver domingos/feriados; <em>CLT art. 386</em> para colaboradoras mulheres (já vem pré-marcado); e <em>Jornada de até 8h24</em> se adotada entre 16/12/2026 e 15/12/2027 (escolhendo entre liminar do STF ou Convenção Coletiva — as demais cláusulas são renumeradas automaticamente).</td>
      </tr>
      <tr>
        <td><strong>2. Acordo de Compensação</strong></td>
        <td>Registra compensação de horas extras dentro do mesmo mês (CLT art. 59, § 6º), permitindo ajustar prazo de aviso prévio, percentual de hora extra e prazo de vigência.</td>
      </tr>
      <tr>
        <td><strong>3. Comunicado Geral</strong></td>
        <td>Aviso coletivo para mural, e-mail ou WhatsApp explicando a transição para toda a equipe. Inclui opção para mostrar ou ocultar o parágrafo das 8h24.</td>
      </tr>
      <tr>
        <td><strong>4. Termo de Ciência</strong></td>
        <td>Recibo mensal da escala entregue ao colaborador. Ative a opção <em>Escala 12×36</em> para substituir automaticamente o 1º item pela regra de plantões de 12h com 36h de descanso.</td>
      </tr>
    </tbody>
  </table>
</section>

<!-- ==================== GUIA DIDÁTICO DAS REGRAS ==================== -->
<section class="page-break" id="sec-5">
  <span class="section-kicker">Seção 03</span>
  <h2 class="section-title">Guia Didático das Regras Trabalhistas</h2>
  <p>A reforma da jornada trouxe uma transição gradual em duas etapas. Veja de forma simples o que muda na prática para a empresa e como o sistema confere cada regra automaticamente.</p>

  <div class="timeline" style="margin:2.5mm 0 3mm 0;">
    <div class="tl-card">
      <div class="tl-period">Até 15/12/2026</div>
      <div class="tl-hours">44h</div>
      <div class="tl-meta"><strong>Divisor 220</strong><br />1 folga por semana<br />Até 8h/dia (ou 7h20 no 6×1)</div>
    </div>
    <div class="tl-card active">
      <div class="tl-period">16/12/2026 a 15/12/2027</div>
      <div class="tl-hours">42h</div>
      <div class="tl-meta"><strong>Divisor 210</strong><br />2 folgas por semana<br />Até 8h/dia (ou 8h24 no 5×2*)</div>
    </div>
    <div class="tl-card final">
      <div class="tl-period">A partir de 16/12/2027</div>
      <div class="tl-hours">40h</div>
      <div class="tl-meta"><strong>Divisor 200</strong><br />2 folgas por semana<br />Até 8h/dia (5×2 clássico)</div>
    </div>
  </div>
  <p style="font-size:7.6pt; color:var(--slate); margin-top:-3mm;">*No modo automático do sistema, semanas completas iniciadas na segunda-feira 14/12/2026 já entram na regra de 42h; e a partir da segunda 13/12/2027 já entram na regra de 40h.</p>

  <h3 class="step-title" style="margin-top:2.5mm; margin-bottom:1.2mm;"><span class="step-num">$</span> Exemplo numérico: por que a hora fica mais cara?</h3>
  <p style="margin-bottom:1.5mm; font-size:8.6pt;">O salário mensal <strong>não pode ser reduzido</strong>. Como o divisor cai de 220 para 210 e depois 200, cada hora extra e adicional noturno custa mais para a empresa:</p>

  <table class="data" style="margin:1.5mm 0 2.5mm 0; font-size:8pt;">
    <thead>
      <tr>
        <th>Período</th>
        <th>Divisor</th>
        <th>Salário R$ 2.400,00 (valor/hora)</th>
        <th>Hora Extra 50% (R$ 2.400)</th>
        <th>14h extras + DSR 1/6</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Até 15/12/2026 (44h)</td>
        <td><strong>220</strong></td>
        <td>R$ 10,91</td>
        <td>R$ 16,36</td>
        <td>R$ 267,27</td>
      </tr>
      <tr>
        <td>16/12/2026 a 15/12/2027 (42h)</td>
        <td><strong>210</strong></td>
        <td><strong>R$ 11,43</strong></td>
        <td><strong>R$ 17,14</strong></td>
        <td><strong>R$ 280,00</strong></td>
      </tr>
      <tr>
        <td>A partir de 16/12/2027 (40h)</td>
        <td><strong>200</strong></td>
        <td>R$ 12,00</td>
        <td>R$ 18,00</td>
        <td>R$ 294,00</td>
      </tr>
    </tbody>
  </table>

  <div class="rule-grid">
    <div class="rule-card">
      <h4>1. Salário mensal inalterado</h4>
      <p>Quem ganha R$ 3.000,00 continua recebendo R$ 3.000,00. O mesmo vale para o piso salarial da categoria.</p>
      <div class="legal"><strong>Base:</strong> EC 141/2026 e Decreto 13.173/2026.</div>
    </div>

    <div class="rule-card orange">
      <h4>2. Duas folgas por semana</h4>
      <p>Cada folga tem 24h seguidas. Apenas convenção ou acordo coletivo pode autorizar espalhar as folgas ao longo do mês.</p>
      <div class="legal"><strong>Base:</strong> EC 141/2026, Decreto 13.173/2026 e CLT art. 67.</div>
    </div>

    <div class="rule-card orange">
      <h4>3. Máximo de 6 dias seguidos</h4>
      <p>Ninguém pode trabalhar 7 dias consecutivos sem folga — folga concedida após o 7º dia gera pagamento em dobro.</p>
      <div class="legal"><strong>Base:</strong> TST OJ 410 da SDI-1 e CLT art. 67.</div>
    </div>

    <div class="rule-card">
      <h4>4. Jornada temporária de até 8h24</h4>
      <p>Entre 16/12/2026 e 15/12/2027, é possível fechar as 42h em 5 dias de 8h24min sem hora extra (por norma coletiva ou liminar do STF).</p>
      <div class="legal"><strong>Base:</strong> Liminar nas ADIs 8.041 e 8.042 (STF) e Portaria MTE 2.041/2026.</div>
    </div>

    <div class="rule-card">
      <h4>5. Domingo: mulheres e comércio</h4>
      <p><strong>Mulheres:</strong> folga no domingo ao menos a cada <strong>2 semanas</strong>.<br /><strong>Comércio:</strong> folga no domingo ao menos a cada <strong>3 semanas</strong>.</p>
      <div class="legal"><strong>Base:</strong> CLT art. 386 e Lei 10.101/2000 (art. 6º, parágrafo único).</div>
    </div>

    <div class="rule-card">
      <h4>6. Interjornada de 11h e 35h</h4>
      <p>Entre o fim de um expediente e o início do próximo deve haver ao menos <strong>11h</strong> de descanso (ou <strong>35h</strong> quando há 1 dia de folga entre eles).</p>
      <div class="legal"><strong>Base:</strong> CLT arts. 66 e 67; Portaria MTE 2.041/2026.</div>
    </div>

    <div class="rule-card">
      <h4>7. Adicional noturno e hora reduzida</h4>
      <p><strong>Urbano (22h–05h):</strong> 20% + hora reduzida (52min30s — 6h de relógio equivalem a 6h51). <strong>Rural:</strong> 25% (lavoura 21h–05h / pecuária 20h–04h).</p>
      <div class="legal"><strong>Base:</strong> CLT art. 73 e Lei 5.889/1973.</div>
    </div>

    <div class="rule-card">
      <h4>8. Regimes especiais (Portaria 2.141/2026)</h4>
      <p><strong>12×36:</strong> 36h de descanso entre plantões. <strong>Telemarketing:</strong> 36h → 34h (16/12/2027) → 30h (16/12/2028). <strong>Especiais e fora da base:</strong> regras próprias.</p>
      <div class="legal"><strong>Base:</strong> Portaria MTE 2.141/2026, NR-17, CLT arts. 59-A e 62.</div>
    </div>
  </div>
</section>

<!-- ==================== FAQ ==================== -->
<section class="page-break" id="sec-6">
  <span class="section-kicker">Seção 04</span>
  <h2 class="section-title">Perguntas Frequentes (FAQ)</h2>

  <div class="faq-item">
    <div class="faq-q">1. Fechei o navegador ou troquei de computador. Perdi minhas escalas?</div>
    <p class="faq-a">Não. Todos os dados são salvos em banco de dados PostgreSQL vinculados à sua conta. Basta entrar com seu e-mail e senha de qualquer computador para continuar de onde parou.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">2. Posso colocar a logomarca da empresa cliente nos documentos?</div>
    <p class="faq-a">Sim! Na aba <strong>Documentos</strong> (ou em <strong>Editar dados</strong> da empresa), clique em <strong>Enviar logo</strong> e escolha um arquivo PNG, JPG, WebP ou SVG (até 500 KB). Ela aparece no preview, no PDF, no arquivo <code>.docx</code> e nas escalas impressas. Quando não há logo enviada, o sistema usa a marca da Inovare.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">3. O aviso diz que a escala tem erro, mas nossa convenção coletiva permite. E agora?</div>
    <p class="faq-a">Confira os três checkboxes em <strong>Parâmetros do mês</strong> (<em>Permitir até 8h24/dia</em>, <em>Acordo de compensação ativo</em> e <em>Espalhar folgas</em>) e o regime cadastrado no funcionário. O sistema segue a regra geral da lei; condições específicas de CCT devem sempre ser conferidas com o Departamento Pessoal.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">4. Qual a diferença entre marcar Feriado (FR) e Folga (F)?</div>
    <p class="faq-a">Use <strong>FR</strong> quando o funcionário trabalharia naquele dia e foi dispensado por causa do feriado — ele não substitui nenhuma das 2 folgas semanais obrigatórias. Use <strong>F</strong> apenas para a folga semanal regular.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">5. Os valores de custo exibidos na escala já são o valor final da folha?</div>
    <p class="faq-a">São <strong>estimativas para planejamento</strong>: consideram horas extras, adicional noturno e reflexo em DSR (1/6). O cálculo oficial de fechamento de folha (incluindo INSS, FGTS, encargos e particularidades de CCT) continua sendo realizado pela equipe da Inovare Contabilidade.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">6. Os documentos gerados em .docx podem ser editados no Word depois?</div>
    <p class="faq-a">Sim. O arquivo baixado é um <code>.docx</code> nativo e totalmente editável (Word, Google Docs ou LibreOffice), já formatado em A4 e sem os quadros internos de orientação.</p>
  </div>

  <div class="faq-item">
    <div class="faq-q">7. O que devo fazer se a legislação ou alguma portaria mudar no futuro?</div>
    <p class="faq-a">Entre em contato com o suporte técnico. Todas as datas de corte, divisores e limites ficam centralizados em um único arquivo de configuração do sistema (<code>src/core/labor-rules/config.ts</code>), documentado no guia <em>docs/MANUTENCAO_REGRAS.md</em>.</p>
  </div>

  <div class="callout" style="margin-top:4mm; padding:3mm 4mm; text-align:center;">
    <img src="${logoDark}" alt="Inovare Contabilidade" style="height:7.5mm; margin-bottom:2mm;" />
    <div class="callout-title" style="color:var(--navy);">Precisa de suporte ou orientação trabalhista?</div>
    <p style="margin-bottom:1mm; font-size:8.4pt;">Fale diretamente com a equipe da <strong>Inovare Contabilidade e Consultoria</strong></p>
    <p style="margin-bottom:0; font-size:8pt; color:var(--slate);">
      WhatsApp: <strong>(87) 9 9916-6408</strong> · <strong>(87) 9 9657-9695</strong> &nbsp;|&nbsp;
      E-mail: <strong>inovare@inovaregaranhuns.com.br</strong><br />
      R. Gen. Manoel Rabêlo, 66 - A, Heliópolis, Garanhuns/PE · www.inovaregaranhuns.com.br
    </p>
  </div>

  <p style="margin-top:3mm; font-size:7pt; color:var(--slate); text-align:center; line-height:1.4;">
    Material de caráter orientativo, baseado nas normas vigentes em dezembro de 2026 (EC 141/2026, Decreto 13.173/2026, Portarias MTE 2.041 e 2.141/2026 e ADIs 8.041/8.042). Não substitui a análise jurídica ou contábil individualizada nem a consulta à convenção coletiva da categoria.
  </p>
</section>

</body>
</html>`;
}

async function main() {
  const required = [
    "01-login.png",
    "02-empresas-turnos.png",
    "03-funcionarios.png",
    "04-mapa-escala.png",
    "05-resumo-alertas.png",
    "06-escala-individual.png",
    "06b-preview-impressao.png",
    "07-simulador.png",
    "08-calculos.png",
    "09-mudancas-lei.png",
    "10-documentos.png",
  ];
  for (const f of required) {
    const p = path.join(SCREENSHOTS_DIR, f);
    if (!fs.existsSync(p)) {
      throw new Error(`Screenshot ausente: ${p}. Execute "npm run docs:capture" primeiro.`);
    }
  }

  console.log("1. Montando HTML editorial do manual...");
  const html = buildHtml();

  console.log("2. Renderizando PDF A4 via Playwright...");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    await page.pdf({
      path: OUTPUT_PDF,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    });
  } finally {
    await browser.close();
  }

  const stat = fs.statSync(OUTPUT_PDF);
  console.log(
    `PDF gerado com sucesso: ${OUTPUT_PDF} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error("Erro ao gerar manual PDF:", err);
  process.exit(1);
});
