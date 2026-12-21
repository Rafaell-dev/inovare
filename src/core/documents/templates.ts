import type {
  CompanyDTO,
  DocumentGeneratePayload,
  DocumentTemplateType,
  EmployeeDTO,
  MonthConfigDTO,
  ShiftDTO,
} from "@/types/domain";
import {
  buildDefaultScheduleRows,
  formatCurrencyBR,
  formatDateExtenso,
  formatMonthYearSlash,
  valorPorExtenso,
} from "./extenso";

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type DocBlock =
  | { type: "heading"; text: string; level?: 1 | 2 }
  | {
      type: "paragraph";
      runs: TextRun[];
      align?: "left" | "center" | "right" | "justify";
      spacingAfter?: "sm" | "md" | "lg";
    }
  | { type: "bullets"; items: TextRun[][] }
  | {
      type: "table";
      headers: string[];
      rows: string[][];
      colWidthsPct?: number[];
      align?: Array<"left" | "center" | "right">;
    }
  | {
      type: "signatures";
      items: Array<{ label: string; name?: string; detail?: string }>;
    };

export interface RenderedDocument {
  template: DocumentTemplateType;
  title: string;
  subtitle: string;
  reference: string;
  fileNameSlug: string;
  blocks: DocBlock[];
}

export interface TemplateMeta {
  type: DocumentTemplateType;
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  requiresEmployee: boolean;
}

export const TEMPLATE_ORDER: DocumentTemplateType[] = [
  "ADITIVO",
  "COMPENSACAO",
  "COMUNICADO",
  "TERMO_CIENCIA",
];

export const TEMPLATE_META: Record<DocumentTemplateType, TemplateMeta> = {
  ADITIVO: {
    type: "ADITIVO",
    title: "TERMO ADITIVO AO CONTRATO DE TRABALHO",
    shortTitle: "Termo Aditivo",
    subtitle:
      "Alteração da jornada e da escala de trabalho · Emenda Constitucional nº 141/2026",
    badge: "Individual",
    requiresEmployee: true,
  },
  COMPENSACAO: {
    type: "COMPENSACAO",
    title: "ACORDO INDIVIDUAL DE COMPENSAÇÃO DE HORAS",
    shortTitle: "Acordo de Compensação",
    subtitle: "Compensação no mesmo mês · CLT, art. 59, § 6º",
    badge: "Individual",
    requiresEmployee: true,
  },
  COMUNICADO: {
    type: "COMUNICADO",
    title: "COMUNICADO AOS COLABORADORES",
    shortTitle: "Comunicado Geral",
    subtitle: "Nova jornada de trabalho",
    badge: "Coletivo",
    requiresEmployee: false,
  },
  TERMO_CIENCIA: {
    type: "TERMO_CIENCIA",
    title: "TERMO DE CIÊNCIA DE ESCALA DE TRABALHO",
    shortTitle: "Termo de Ciência",
    subtitle: "Confirmação mensal de escala recebida",
    badge: "Mensal",
    requiresEmployee: true,
  },
};

export interface BuildRenderedDocumentInput {
  template: DocumentTemplateType;
  company: CompanyDTO;
  employee: EmployeeDTO | null;
  shift: ShiftDTO | null;
  payload: DocumentGeneratePayload;
  monthConfig: MonthConfigDTO;
}

const PLACEHOLDER_LINE = "________________________________________";

function orPlaceholder(value: string | undefined | null, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function getDefaultIssueDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveWeeklyHours(
  employee: EmployeeDTO | null,
  payload: DocumentGeneratePayload,
  monthConfig: MonthConfigDTO
): number {
  if (payload.weeklyHours && payload.weeklyHours > 0) return payload.weeklyHours;
  if (employee?.customWeeklyHours && employee.customWeeklyHours > 0) {
    return employee.customWeeklyHours;
  }
  if (monthConfig.ruleMode === "FINAL_40") return 40;
  if (monthConfig.ruleMode === "PRE_2026") return 44;
  return 42;
}

function resolveDivisor(
  weeklyHours: number,
  payload: DocumentGeneratePayload
): number {
  if (payload.divisor && payload.divisor > 0) return payload.divisor;
  if (weeklyHours <= 40) return 200;
  if (weeklyHours <= 42) return 210;
  return 220;
}

function slugifyFilePart(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function clauseHeading(index: number, title: string): DocBlock {
  return {
    type: "heading",
    level: 2,
    text: `CLÁUSULA ${index}ª – ${title.toUpperCase()}`,
  };
}

function buildEmployerQualificationRuns(company: CompanyDTO): TextRun[] {
  const name = orPlaceholder(company.name, "[RAZÃO SOCIAL DA EMPRESA]");
  const cnpj = orPlaceholder(company.cnpj, "[CNPJ]");
  const address = orPlaceholder(company.address, "[ENDEREÇO COMPLETO]");
  const repName = orPlaceholder(
    company.representativeName,
    "[NOME DO REPRESENTANTE LEGAL]"
  );
  const repRole = orPlaceholder(company.representativeRole, "[CARGO]");

  return [
    { text: "EMPREGADOR: ", bold: true },
    { text: name, bold: true },
    { text: ", pessoa jurídica de direito privado, inscrita no CNPJ sob o nº " },
    { text: cnpj, bold: true },
    { text: ", com sede na " },
    { text: address },
    { text: ", neste ato representada por " },
    { text: repName, bold: true },
    { text: ", " },
    { text: repRole },
    { text: "." },
  ];
}

function buildEmployeeQualificationRuns(employee: EmployeeDTO | null): TextRun[] {
  const name = orPlaceholder(employee?.name, "[NOME COMPLETO DO(A) EMPREGADO(A)]");
  const cpf = orPlaceholder(employee?.cpf, "[CPF]");
  const role = orPlaceholder(employee?.role, "[FUNÇÃO/CARGO]");
  const admission = employee?.admissionDate
    ? formatDateExtenso(employee.admissionDate)
    : "[DATA DE ADMISSÃO]";

  return [
    { text: "EMPREGADO(A): ", bold: true },
    { text: name, bold: true },
    { text: ", inscrito(a) no CPF sob o nº " },
    { text: cpf, bold: true },
    { text: ", exercente da função de " },
    { text: role, bold: true },
    { text: ", admitido(a) em " },
    { text: admission },
    { text: "." },
  ];
}

function build8h24BasisRuns(payload: DocumentGeneratePayload): TextRun[] {
  if (payload.opt8h24Basis === "COLETIVA") {
    const num = orPlaceholder(
      payload.collectiveAgreementNumber,
      "[NÚMERO DA CONVENÇÃO/ACORDO COLETIVO]"
    );
    const dt = payload.collectiveAgreementDate
      ? formatDateExtenso(payload.collectiveAgreementDate)
      : "[DATA DA ASSINATURA]";
    return [
      {
        text: "A adoção da jornada diária de até 8 (oito) horas e 24 (vinte e quatro) minutos, de segunda a sexta-feira, para fins de cumprimento integral da carga semanal de 42 (quarenta e duas) horas sem expediente aos sábados, fundamenta-se na ",
      },
      {
        text: `Convenção/Acordo Coletivo de Trabalho nº ${num}, firmado em ${dt}`,
        bold: true,
      },
      {
        text: ", observados os limites legais e o intervalo intrajornada obrigatório.",
      },
    ];
  }

  return [
    {
      text: "A adoção da jornada diária de até 8 (oito) horas e 24 (vinte e quatro) minutos, de segunda a sexta-feira, para fins de cumprimento integral da carga semanal de 42 (quarenta e duas) horas sem expediente aos sábados, fundamenta-se na ",
    },
    {
      text: "medida liminar proferida pelo Supremo Tribunal Federal (STF) nas ADIs 8.041 e 8.042",
      bold: true,
    },
    {
      text: ", ficando condicionada à vigência da referida decisão ou à superveniência de norma coletiva ou lei dispondo em sentido diverso, hipótese em que a escala será imediatamente readequada sem prejuízo salarial.",
    },
  ];
}

function buildAditivo(input: BuildRenderedDocumentInput): RenderedDocument {
  const { company, employee, shift, payload, monthConfig } = input;
  const cityState = orPlaceholder(payload.cityState || company.cityState, "Garanhuns/PE");
  const issueDate = payload.issueDate || getDefaultIssueDate();
  const effectiveDate = payload.effectiveDate || "2026-12-16";
  const weeklyHours = resolveWeeklyHours(employee, payload, monthConfig);
  const divisor = resolveDivisor(weeklyHours, payload);
  const salaryValue = employee?.salary ?? 0;
  const salaryFormatted = formatCurrencyBR(salaryValue);
  const salaryWords = valorPorExtenso(salaryValue);
  const scheduleRows =
    payload.scheduleRows && payload.scheduleRows.length > 0
      ? payload.scheduleRows
      : buildDefaultScheduleRows(shift, weeklyHours, payload.opt8h24, payload.opt12x36);

  const blocks: DocBlock[] = [
    { type: "paragraph", runs: buildEmployerQualificationRuns(company), align: "justify", spacingAfter: "sm" },
    { type: "paragraph", runs: buildEmployeeQualificationRuns(employee), align: "justify", spacingAfter: "md" },
    {
      type: "paragraph",
      runs: [
        {
          text: "As partes acima qualificadas têm, entre si, justo e acordado o presente ",
        },
        { text: "TERMO ADITIVO AO CONTRATO DE TRABALHO", bold: true },
        {
          text: ", em conformidade com a Emenda Constitucional nº 141/2026 e a Consolidação das Leis do Trabalho (CLT), que se regerá pelas cláusulas e condições a seguir:",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    },
  ];

  let clause = 1;

  // Cláusula 1ª - Do Objeto
  blocks.push(clauseHeading(clause++, "Do Objeto"));
  blocks.push({
    type: "paragraph",
    runs: [
      {
        text: "O presente Termo Aditivo tem por objeto a adequação da jornada e da escala de trabalho do(a) EMPREGADO(A), a partir de ",
      },
      { text: formatDateExtenso(effectiveDate), bold: true },
      {
        text: ", em observância às disposições da Emenda Constitucional nº 141/2026, permanecendo inalteradas as demais condições contratuais que não conflitarem com este instrumento.",
      },
    ],
    align: "justify",
    spacingAfter: "md",
  });

  // Cláusula 2ª - Da Nova Jornada e Escala
  blocks.push(clauseHeading(clause++, "Da Nova Jornada e Escala de Trabalho"));
  blocks.push({
    type: "paragraph",
    runs: [
      { text: "A jornada contratual passa a observar o limite máximo de " },
      { text: `${weeklyHours} (${valorNumeroExtensoSimples(weeklyHours)}) horas semanais`, bold: true },
      {
        text: ", distribuídas conforme o quadro de horários abaixo, respeitado o intervalo intrajornada para repouso e alimentação:",
      },
    ],
    align: "justify",
    spacingAfter: "sm",
  });

  blocks.push({
    type: "table",
    headers: ["Dias da semana", "Entrada", "Intervalo", "Saída", "Horas/dia"],
    rows: scheduleRows.map((row) => [
      row.daysLabel,
      row.startTime,
      row.breakRange,
      row.endTime,
      row.dailyHoursLabel,
    ]),
    colWidthsPct: [34, 14, 24, 14, 14],
    align: ["left", "center", "center", "center", "center"],
  });

  if (payload.optRevezamento) {
    blocks.push({
      type: "paragraph",
      runs: [
        { text: "Parágrafo único. ", bold: true, italic: true },
        {
          text: "Em razão das necessidades operacionais do EMPREGADOR, a escala poderá ser organizada em regime de revezamento, mediante divulgação prévia ao(à) EMPREGADO(A) com antecedência mínima razoável, assegurados o limite semanal contratado, o repouso semanal remunerado e os intervalos legais.",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    });
  }

  // Cláusula 3ª - Do Repouso Semanal Remunerado e Intervalos
  blocks.push(clauseHeading(clause++, "Do Repouso Semanal Remunerado e Intervalos"));
  blocks.push({
    type: "paragraph",
    runs: [
      { text: "Ficam assegurados ao(à) EMPREGADO(A) " },
      { text: "2 (dois) dias de descanso semanal remunerado", bold: true },
      {
        text: ", preferencialmente consecutivos e coincidindo com o domingo sempre que possível, observadas as regras aplicáveis à atividade econômica da empresa e à legislação vigente.",
      },
    ],
    align: "justify",
    spacingAfter: "sm",
  });

  blocks.push({
    type: "paragraph",
    runs: [
      { text: "Parágrafo primeiro. ", bold: true, italic: true },
      {
        text: "Entre duas jornadas consecutivas de trabalho será rigorosamente observado o intervalo mínimo de 11 (onze) horas consecutivas para descanso (CLT, art. 66).",
      },
    ],
    align: "justify",
    spacingAfter: payload.optMulher ? "sm" : "md",
  });

  if (payload.optMulher) {
    blocks.push({
      type: "paragraph",
      runs: [
        { text: "Parágrafo segundo. ", bold: true, italic: true },
        {
          text: "Na hipótese de trabalho em dias de domingo, será garantido à EMPREGADA o revezamento quinzenal de folga dominical, nos termos do art. 386 da CLT.",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    });
  }

  // Cláusula 4ª - Do Salário e do Divisor
  blocks.push(clauseHeading(clause++, "Do Salário e do Divisor Mensal"));
  blocks.push({
    type: "paragraph",
    runs: [
      {
        text: "O salário mensal do(a) EMPREGADO(A) permanece integralmente preservado no valor de ",
      },
      {
        text: `R$ ${salaryFormatted} (${salaryWords})`,
        bold: true,
      },
      {
        text: ", vedada qualquer redução salarial em decorrência da diminuição da jornada semanal. Para apuração do valor do salário-hora, inclusive para cálculo de horas extraordinárias e adicionais, aplica-se o divisor mensal de ",
      },
      { text: String(divisor), bold: true },
      {
        text: `, compatível com a jornada semanal de ${weeklyHours} horas.`,
      },
    ],
    align: "justify",
    spacingAfter: "md",
  });

  // Cláusula condicional - 8h24
  if (payload.opt8h24) {
    blocks.push(clauseHeading(clause++, "Da Jornada Diária de até 8h24 (De Segunda a Sexta-Feira)"));
    blocks.push({
      type: "paragraph",
      runs: build8h24BasisRuns(payload),
      align: "justify",
      spacingAfter: "md",
    });
  }

  // Cláusula - Da Redução para 40 Horas (16/12/2027)
  blocks.push(clauseHeading(clause++, "Da Redução para 40 Horas Semanais"));
  blocks.push({
    type: "paragraph",
    runs: [
      { text: "Nos termos do cronograma da Emenda Constitucional nº 141/2026, a partir de " },
      { text: "16 de dezembro de 2027", bold: true },
      {
        text: ", a duração máxima semanal do trabalho será reduzida para ",
      },
      { text: "40 (quarenta) horas semanais", bold: true },
      {
        text: ", passando a ser adotado o divisor mensal ",
      },
      { text: "200", bold: true },
      {
        text: ", sem redução do salário contratual, mediante simples atualização da escala e registro interno de ponto.",
      },
    ],
    align: "justify",
    spacingAfter: "md",
  });

  // Cláusula - Da Ausência de Prejuízo (CLT art. 468)
  blocks.push(clauseHeading(clause++, "Da Ausência de Prejuízo"));
  blocks.push({
    type: "paragraph",
    runs: [
      {
        text: "As partes declaram que a presente alteração decorre de adequação legal e de comum acordo, não acarretando prejuízo direto ou indireto ao(à) EMPREGADO(A), em plena conformidade com o art. 468 da Consolidação das Leis do Trabalho (CLT).",
      },
    ],
    align: "justify",
    spacingAfter: "md",
  });

  // Cláusula - Das Demais Cláusulas
  blocks.push(clauseHeading(clause++, "Das Demais Cláusulas"));
  blocks.push({
    type: "paragraph",
    runs: [
      {
        text: "Permanecem em pleno vigor todas as demais cláusulas e condições previstas no contrato individual de trabalho originário que não tenham sido expressamente alteradas por este Termo Aditivo. E, por estarem justas e contratadas, as partes assinam o presente instrumento em 2 (duas) vias de igual teor e forma, na presença das testemunhas abaixo.",
      },
    ],
    align: "justify",
    spacingAfter: "lg",
  });

  blocks.push({
    type: "paragraph",
    runs: [
      { text: `${cityState}, ${formatDateExtenso(issueDate)}.` },
    ],
    align: "right",
    spacingAfter: "lg",
  });

  blocks.push({
    type: "signatures",
    items: [
      {
        label: "EMPREGADOR",
        name: orPlaceholder(company.name, PLACEHOLDER_LINE),
        detail: company.representativeName
          ? `${company.representativeName}${company.representativeRole ? ` · ${company.representativeRole}` : ""}`
          : "Representante legal",
      },
      {
        label: "EMPREGADO(A)",
        name: orPlaceholder(employee?.name, PLACEHOLDER_LINE),
        detail: employee?.cpf ? `CPF: ${employee.cpf}` : "Assinatura do(a) colaborador(a)",
      },
      {
        label: "TESTEMUNHA 1",
        detail: "Nome / CPF",
      },
      {
        label: "TESTEMUNHA 2",
        detail: "Nome / CPF",
      },
    ],
  });

  const empSlug = employee?.name ? `-${slugifyFilePart(employee.name)}` : "";
  return {
    template: "ADITIVO",
    title: "TERMO ADITIVO AO CONTRATO DE TRABALHO",
    subtitle:
      "Alteração da jornada e da escala de trabalho · Emenda Constitucional nº 141/2026",
    reference: `Vigência a partir de ${formatDateExtenso(effectiveDate)}`,
    fileNameSlug: `termo-aditivo-jornada${empSlug}`,
    blocks,
  };
}

function buildCompensacao(input: BuildRenderedDocumentInput): RenderedDocument {
  const { company, employee, payload, monthConfig } = input;
  const cityState = orPlaceholder(payload.cityState || company.cityState, "Garanhuns/PE");
  const issueDate = payload.issueDate || getDefaultIssueDate();
  const effectiveDate = payload.effectiveDate || issueDate;
  const noticeHours = payload.compensationNoticeHours ?? 48;
  const noticeMethod = orPlaceholder(
    payload.compensationNoticeMethod,
    "preferencialmente por escrito"
  );
  const overtimePct = payload.overtimePct ?? company.extraHourPct ?? 50;
  const agreementTerm = orPlaceholder(payload.agreementTerm, "indeterminado");
  const terminationNoticeDays = payload.terminationNoticeDays ?? 30;
  const weeklyHours = resolveWeeklyHours(employee, payload, monthConfig);

  const blocks: DocBlock[] = [
    { type: "paragraph", runs: buildEmployerQualificationRuns(company), align: "justify", spacingAfter: "sm" },
    { type: "paragraph", runs: buildEmployeeQualificationRuns(employee), align: "justify", spacingAfter: "md" },
    {
      type: "paragraph",
      runs: [
        {
          text: "Pelo presente instrumento particular, com fundamento no ",
        },
        { text: "art. 59, § 6º, da Consolidação das Leis do Trabalho (CLT)", bold: true },
        {
          text: ", as partes ajustam o presente Acordo Individual de Compensação de Horas de Trabalho, mediante as cláusulas seguintes:",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    },

    clauseHeading(1, "Do Objeto e da Modalidade de Compensação"),
    {
      type: "paragraph",
      runs: [
        {
          text: `Fica instituído o regime individual de compensação de horas trabalhadas além da jornada contratual de ${weeklyHours} horas semanais, com a correspondente diminuição ou supressão de horas em outro(s) dia(s) de trabalho, de modo que a compensação ocorra integralmente `,
        },
        { text: "dentro do mesmo mês de competência", bold: true },
        { text: ", sem que seja ultrapassado o limite legal de 10 (dez) horas diárias." },
      ],
      align: "justify",
      spacingAfter: "md",
    },

    clauseHeading(2, "Da Comunicação Prévia e do Controle"),
    {
      type: "paragraph",
      runs: [
        {
          text: "A necessidade de prorrogação ou a data designada para a folga compensatória será comunicada ao(à) EMPREGADO(A) com antecedência mínima de ",
        },
        { text: `${noticeHours} (${valorNumeroExtensoSimples(noticeHours)}) horas`, bold: true },
        { text: `, ${noticeMethod}, devendo todas as entradas, saídas e compensações ser fielmente registradas no controle de ponto mantido pelo EMPREGADOR.` },
      ],
      align: "justify",
      spacingAfter: "md",
    },

    clauseHeading(3, "Das Horas Não Compensadas no Mês"),
    {
      type: "paragraph",
      runs: [
        {
          text: "As horas excedentes que não forem efetivamente compensadas dentro do mesmo mês serão pagas como horas extraordinárias na folha de pagamento da respectiva competência, acrescidas do adicional de ",
        },
        { text: `${overtimePct}%`, bold: true },
        {
          text: " (ou percentual superior previsto em convenção coletiva da categoria), com os reflexos legais cabíveis, inclusive no descanso semanal remunerado.",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    },

    clauseHeading(4, "Da Vigência"),
    {
      type: "paragraph",
      runs: [
        { text: "O presente acordo entra em vigor em " },
        { text: formatDateExtenso(effectiveDate), bold: true },
        { text: " e vigorará por prazo " },
        { text: agreementTerm, bold: true },
        {
          text: ", observando integralmente a legislação trabalhista e os instrumentos coletivos aplicáveis.",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    },

    clauseHeading(5, "Da Rescisão e das Disposições Gerais"),
    {
      type: "paragraph",
      runs: [
        {
          text: "Qualquer das partes poderá rescindir o presente acordo mediante comunicação escrita com antecedência mínima de ",
        },
        { text: `${terminationNoticeDays} (${valorNumeroExtensoSimples(terminationNoticeDays)}) dias`, bold: true },
        {
          text: ". Em caso de encerramento do contrato de trabalho ou deste acordo, eventual saldo de horas positivas será quitado com o adicional previsto na Cláusula 3ª, ficando vedado o desconto de eventual saldo negativo decorrente de organização da empresa.",
        },
      ],
      align: "justify",
      spacingAfter: "lg",
    },

    {
      type: "paragraph",
      runs: [{ text: `${cityState}, ${formatDateExtenso(issueDate)}.` }],
      align: "right",
      spacingAfter: "lg",
    },

    {
      type: "signatures",
      items: [
        {
          label: "EMPREGADOR",
          name: orPlaceholder(company.name, PLACEHOLDER_LINE),
          detail: company.representativeName
            ? `${company.representativeName}${company.representativeRole ? ` · ${company.representativeRole}` : ""}`
            : "Representante legal",
        },
        {
          label: "EMPREGADO(A)",
          name: orPlaceholder(employee?.name, PLACEHOLDER_LINE),
          detail: employee?.cpf ? `CPF: ${employee.cpf}` : "Assinatura do(a) colaborador(a)",
        },
        { label: "TESTEMUNHA 1", detail: "Nome / CPF" },
        { label: "TESTEMUNHA 2", detail: "Nome / CPF" },
      ],
    },
  ];

  const empSlug = employee?.name ? `-${slugifyFilePart(employee.name)}` : "";
  return {
    template: "COMPENSACAO",
    title: "ACORDO INDIVIDUAL DE COMPENSAÇÃO DE HORAS",
    subtitle: "Compensação no mesmo mês · CLT, art. 59, § 6º",
    reference: `Vigência a partir de ${formatDateExtenso(effectiveDate)}`,
    fileNameSlug: `acordo-compensacao-horas${empSlug}`,
    blocks,
  };
}

function buildComunicado(input: BuildRenderedDocumentInput): RenderedDocument {
  const { company, employee, payload, monthConfig } = input;
  const cityState = orPlaceholder(payload.cityState || company.cityState, "Garanhuns/PE");
  const issueDate = payload.issueDate || getDefaultIssueDate();
  const effectiveDate = payload.effectiveDate || "2026-12-16";
  const weeklyHours = resolveWeeklyHours(employee, payload, monthConfig);
  const companyName = orPlaceholder(company.name, "[NOME DA EMPRESA]");
  const hrDepartment = orPlaceholder(payload.hrDepartment, "Departamento Pessoal / RH");
  const hrContact = orPlaceholder(
    payload.hrContact,
    "atendimento presencial no setor responsável"
  );

  const blocks: DocBlock[] = [
    {
      type: "paragraph",
      runs: [
        { text: "De: ", bold: true },
        { text: companyName },
      ],
      spacingAfter: "sm",
    },
    {
      type: "paragraph",
      runs: [
        { text: "Para: ", bold: true },
        { text: "Todos os colaboradores" },
      ],
      spacingAfter: "sm",
    },
    {
      type: "paragraph",
      runs: [
        { text: "Data: ", bold: true },
        { text: formatDateExtenso(issueDate) },
      ],
      spacingAfter: "md",
    },
    {
      type: "paragraph",
      runs: [{ text: "Prezados(as) colaboradores(as)," }],
      spacingAfter: "sm",
    },
    {
      type: "paragraph",
      runs: [
        {
          text: "Em cumprimento à Emenda Constitucional nº 141/2026 e reafirmando nosso compromisso com o bem-estar da equipe e a transparência nas relações de trabalho, comunicamos a adequação da nossa jornada e escala de trabalho a partir de ",
        },
        { text: formatDateExtenso(effectiveDate), bold: true },
        { text: "." },
      ],
      align: "justify",
      spacingAfter: "md",
    },
    {
      type: "heading",
      level: 2,
      text: "O QUE MUDA NA PRÁTICA",
    },
    {
      type: "bullets",
      items: [
        [
          { text: `Jornada semanal de ${weeklyHours} horas: `, bold: true },
          {
            text: "a duração máxima semanal passa a ser reduzida conforme a etapa vigente da transição legal.",
          },
        ],
        [
          { text: "Folgas: 2 (dois) dias por semana: ", bold: true },
          {
            text: "todos os colaboradores passam a contar com dois dias de descanso semanal remunerado, conforme a escala da sua equipe.",
          },
        ],
        [
          { text: "Salário não muda: ", bold: true },
          {
            text: "não haverá qualquer redução salarial ou perda de benefícios fixos em razão da nova jornada.",
          },
        ],
        [
          { text: "Horário individual em Termo Aditivo: ", bold: true },
          {
            text: "o horário específico de entrada, intervalo e saída de cada colaborador será formalizado individualmente por meio de Termo Aditivo ao contrato de trabalho.",
          },
        ],
        [
          { text: "Próxima etapa (40 horas semanais): ", bold: true },
          {
            text: "a partir de 16/12/2027, a jornada máxima semanal passará automaticamente para 40 horas, novamente sem redução salarial.",
          },
        ],
      ],
    },
  ];

  if (payload.opt8h24) {
    const basisText =
      payload.opt8h24Basis === "COLETIVA"
        ? `com fundamento na Convenção/Acordo Coletivo nº ${orPlaceholder(payload.collectiveAgreementNumber, "[NÚMERO]")} (${payload.collectiveAgreementDate ? formatDateExtenso(payload.collectiveAgreementDate) : "[DATA]"})`
        : "com fundamento na medida liminar do STF nas ADIs 8.041 e 8.042";
    blocks.push({
      type: "paragraph",
      runs: [
        { text: "Observação sobre a jornada de 8h24 (segunda a sexta): ", bold: true },
        {
          text: `para as equipes com folga fixa aos sábados e domingos, a jornada diária poderá ser de até 8 horas e 24 minutos de segunda a sexta-feira (${basisText}), mantendo o intervalo intrajornada normal e o limite total de 42 horas semanais.`,
        },
      ],
      align: "justify",
      spacingAfter: "md",
    });
  }

  blocks.push({
    type: "paragraph",
    runs: [
      {
        text: "A escala detalhada de cada setor será divulgada com antecedência pelo gestor imediato. Em caso de dúvidas sobre horários, folgas, registro de ponto ou assinatura do termo aditivo, procure o setor de ",
      },
      { text: hrDepartment, bold: true },
      { text: ` (${hrContact}).` },
    ],
    align: "justify",
    spacingAfter: "md",
  });

  blocks.push({
    type: "paragraph",
    runs: [{ text: "Contamos com a colaboração e o engajamento de todos." }],
    spacingAfter: "lg",
  });

  blocks.push({
    type: "paragraph",
    runs: [{ text: `${cityState}, ${formatDateExtenso(issueDate)}.` }],
    align: "right",
    spacingAfter: "lg",
  });

  blocks.push({
    type: "signatures",
    items: [
      {
        label: orPlaceholder(company.name, "EMPRESA"),
        name: orPlaceholder(company.representativeName, PLACEHOLDER_LINE),
        detail: orPlaceholder(company.representativeRole, "Representante Legal / Direção"),
      },
    ],
  });

  return {
    template: "COMUNICADO",
    title: "COMUNICADO AOS COLABORADORES",
    subtitle: "Nova jornada de trabalho",
    reference: `Vigência a partir de ${formatDateExtenso(effectiveDate)}`,
    fileNameSlug: `comunicado-nova-jornada-${slugifyFilePart(companyName || "empresa")}`,
    blocks,
  };
}

function buildTermoCiencia(input: BuildRenderedDocumentInput): RenderedDocument {
  const { company, employee, payload } = input;
  const cityState = orPlaceholder(payload.cityState || company.cityState, "Garanhuns/PE");
  const issueDate = payload.issueDate || getDefaultIssueDate();
  const referenceMonth = payload.referenceMonth || issueDate.slice(0, 7);
  const deliveryDate = payload.deliveryDate || issueDate;
  const refLabel = formatMonthYearSlash(referenceMonth);

  const firstBullet: TextRun[] = payload.opt12x36
    ? [
        {
          text: "cumprirei plantões de 12 horas seguidas, com 36 horas de descanso entre eles, nos dias indicados na escala;",
        },
      ]
    : [
        {
          text: "cumprirei os dias de trabalho, horários de entrada, intervalo e saída, bem como os dias de folga semanal indicados na escala;",
        },
      ];

  const blocks: DocBlock[] = [
    { type: "paragraph", runs: buildEmployerQualificationRuns(company), align: "justify", spacingAfter: "sm" },
    { type: "paragraph", runs: buildEmployeeQualificationRuns(employee), align: "justify", spacingAfter: "md" },
    {
      type: "paragraph",
      runs: [
        { text: "Eu, acima qualificado(a), declaro ter recebido em " },
        { text: formatDateExtenso(deliveryDate), bold: true },
        { text: " a minha escala de trabalho referente ao mês de " },
        { text: refLabel, bold: true },
        {
          text: ", com antecedência suficiente para minha organização pessoal e familiar, e dou ciência de que:",
        },
      ],
      align: "justify",
      spacingAfter: "md",
    },
    {
      type: "bullets",
      items: [
        firstBullet,
        [
          {
            text: "registrarei diariamente e com exatidão todos os horários de início, intervalo e término da jornada no sistema de ponto da empresa;",
          },
        ],
        [
          {
            text: "eventuais trocas de folga, plantão ou turno somente poderão ocorrer mediante solicitação prévia e autorização expressa da gestão responsável;",
          },
        ],
        [
          {
            text: "comunicarei imediatamente ao superior hierárquico ou ao Departamento Pessoal qualquer divergência identificada na escala ou imprevisto que impeça meu comparecimento.",
          },
        ],
      ],
    },
    {
      type: "paragraph",
      runs: [
        {
          text: "Declaro, por fim, que permaneço com uma cópia da referida escala e que todas as eventuais dúvidas sobre os horários previstos foram devidamente esclarecidas.",
        },
      ],
      align: "justify",
      spacingAfter: "lg",
    },
    {
      type: "paragraph",
      runs: [{ text: `${cityState}, ${formatDateExtenso(issueDate)}.` }],
      align: "right",
      spacingAfter: "lg",
    },
    {
      type: "signatures",
      items: [
        {
          label: "EMPREGADO(A)",
          name: orPlaceholder(employee?.name, PLACEHOLDER_LINE),
          detail: employee?.cpf ? `CPF: ${employee.cpf}` : "Assinatura do(a) colaborador(a)",
        },
        {
          label: "EMPREGADOR / GESTOR RESPONSÁVEL",
          name: orPlaceholder(company.name, PLACEHOLDER_LINE),
          detail: company.representativeName || "Assinatura e carimbo",
        },
      ],
    },
  ];

  const empSlug = employee?.name ? `-${slugifyFilePart(employee.name)}` : "";
  return {
    template: "TERMO_CIENCIA",
    title: "TERMO DE CIÊNCIA DE ESCALA DE TRABALHO",
    subtitle: `Mês de referência: ${refLabel}`,
    reference: `Competência ${refLabel}`,
    fileNameSlug: `termo-ciencia-escala-${referenceMonth}${empSlug}`,
    blocks,
  };
}

function valorNumeroExtensoSimples(num: number): string {
  const map: Record<number, string> = {
    12: "doze",
    15: "quinze",
    20: "vinte",
    24: "vinte e quatro",
    30: "trinta",
    36: "trinta e seis",
    40: "quarenta",
    42: "quarenta e duas",
    44: "quarenta e quatro",
    48: "quarenta e oito",
    60: "sessenta",
    72: "setenta e duas",
  };
  return map[num] ?? String(num);
}

/**
 * Constrói o documento estruturado único usado simultaneamente pelo Preview HTML e pelo gerador .docx.
 * NÃO inclui quadros "Orientações de uso" dentro do documento.
 */
export function buildRenderedDocument(
  input: BuildRenderedDocumentInput
): RenderedDocument {
  switch (input.template) {
    case "ADITIVO":
      return buildAditivo(input);
    case "COMPENSACAO":
      return buildCompensacao(input);
    case "COMUNICADO":
      return buildComunicado(input);
    case "TERMO_CIENCIA":
      return buildTermoCiencia(input);
  }
}

/**
 * Orientações práticas para exibição APENAS na interface do DP (print:hidden).
 * Nunca devem ser incluídas no documento impresso ou no arquivo .docx.
 */
export function getTemplateGuidance(template: DocumentTemplateType): string[] {
  switch (template) {
    case "ADITIVO":
      return [
        "Emita em 2 vias: uma para o prontuário do colaborador (ou assinatura digital) e outra entregue ao empregado.",
        "Confira sempre a convenção coletiva da categoria antes de ativar a cláusula de jornada diária de 8h24 ou revezamento.",
        "Para empregadas que trabalham aos domingos, mantenha marcada a opção do art. 386 da CLT (folga dominical quinzenal).",
        "Verifique se o divisor salarial (210 para 42h, 200 para 40h) está parametrizado corretamente na folha de pagamento.",
      ];
    case "COMPENSACAO":
      return [
        "Este modelo é voltado à compensação de horas dentro do mesmo mês (CLT, art. 59, § 6º), que dispensa acordo coletivo.",
        "Para banco de horas de até 6 meses ou 1 ano, utilize acordo individual específico (6 meses) ou convenção coletiva (1 ano).",
        "Mantenha o espelho de ponto organizado para demonstrar que as horas extras foram efetivamente compensadas no mês.",
        "Horas não compensadas até o fechamento da competência devem ser pagas como extras com o adicional aplicável.",
      ];
    case "COMUNICADO":
      return [
        "Fixe o comunicado no mural interno e envie também pelos canais oficiais (e-mail ou grupo corporativo) antes da vigência.",
        "O comunicado informa a transição geral, mas não substitui o Termo Aditivo individual assinado por cada colaborador.",
        "Atualize o contato do RH/DP para centralizar dúvidas sobre escalas, folgas e registros de ponto.",
      ];
    case "TERMO_CIENCIA":
      return [
        "Colha a assinatura com antecedência ao início do mês de referência (recomenda-se pelo menos 7 a 15 dias antes).",
        "Para colaboradores no regime 12×36, ative a opção correspondente para adequar automaticamente o texto de ciência.",
        "Arquive o termo junto ao espelho da escala assinada daquele mês para fins de comprovação trabalhista.",
      ];
  }
}
