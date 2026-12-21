import type { DocumentScheduleRow, ShiftDTO } from "@/types/domain";

const UNIDADES = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
];

const ESPECIAIS = [
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];

const DEZENAS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];

const CENTENAS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

const MESES_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function tripletToWords(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";

  const parts: string[] = [];
  const c = Math.floor(n / 100);
  const rest = n % 100;

  if (c > 0) {
    parts.push(CENTENAS[c]);
  }

  if (rest >= 10 && rest <= 19) {
    parts.push(ESPECIAIS[rest - 10]);
  } else {
    const d = Math.floor(rest / 10);
    const u = rest % 10;
    if (d > 0) parts.push(DEZENAS[d]);
    if (u > 0) parts.push(UNIDADES[u]);
  }

  return parts.join(" e ");
}

function integerToWords(n: number): string {
  if (n === 0) return "zero";

  const scales: Array<{ singular: string; plural: string }> = [
    { singular: "", plural: "" },
    { singular: "mil", plural: "mil" },
    { singular: "milhão", plural: "milhões" },
    { singular: "bilhão", plural: "bilhões" },
    { singular: "trilhão", plural: "trilhões" },
  ];

  const groups: number[] = [];
  let remaining = n;
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const active: Array<{ value: number; scaleIndex: number; text: string }> = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const val = groups[i];
    if (val === 0) continue;

    const scale = scales[i] ?? { singular: "", plural: "" };
    let text = "";
    if (i === 1) {
      text = val === 1 ? "mil" : `${tripletToWords(val)} mil`;
    } else if (i === 0) {
      text = tripletToWords(val);
    } else {
      const label = val === 1 ? scale.singular : scale.plural;
      text = `${tripletToWords(val)} ${label}`;
    }

    active.push({ value: val, scaleIndex: i, text });
  }

  if (active.length === 0) return "zero";
  if (active.length === 1) return active[0].text;

  let result = active[0].text;
  for (let i = 1; i < active.length; i++) {
    const item = active[i];
    const isLast = i === active.length - 1;
    const isSimple = item.value < 100 || item.value % 100 === 0;

    if (isLast && isSimple) {
      result += ` e ${item.text}`;
    } else if (item.scaleIndex === 0) {
      result += ` ${item.text}`;
    } else {
      result += `, ${item.text}`;
    }
  }

  return result;
}

/**
 * Converte um valor monetário em reais para extenso em português brasileiro.
 * Exemplos:
 * - 2400 -> "dois mil e quatrocentos reais"
 * - 1518.5 -> "mil quinhentos e dezoito reais e cinquenta centavos"
 * - 1 -> "um real"
 * - 0.5 -> "cinquenta centavos"
 */
export function valorPorExtenso(valor: number): string {
  if (!Number.isFinite(valor)) return "zero reais";

  const isNegative = valor < 0;
  const absCents = Math.round(Math.abs(valor) * 100);
  const reais = Math.floor(absCents / 100);
  const centavos = absCents % 100;

  if (reais === 0 && centavos === 0) {
    return "zero reais";
  }

  const parts: string[] = [];

  if (reais > 0) {
    const reaisWords = integerToWords(reais);
    const isExactMillionOrHigher = reais >= 1_000_000 && reais % 1_000_000 === 0;
    const unit =
      reais === 1
        ? "real"
        : isExactMillionOrHigher
          ? "de reais"
          : "reais";
    parts.push(`${reaisWords} ${unit}`);
  }

  if (centavos > 0) {
    const centavosWords = integerToWords(centavos);
    const unit = centavos === 1 ? "centavo" : "centavos";
    parts.push(`${centavosWords} ${unit}`);
  }

  const text = parts.join(" e ");
  return isNegative ? `menos ${text}` : text;
}

/**
 * Formata uma data ISO YYYY-MM-DD por extenso.
 * Exemplo: "2026-12-19" -> "19 de dezembro de 2026"
 */
export function formatDateExtenso(isoDate: string): string {
  if (!isoDate) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MESES_PT[monthIdx];
  if (!monthName || day < 1 || day > 31) return isoDate;

  return `${day} de ${monthName} de ${year}`;
}

/**
 * Formata competência YYYY-MM no padrão "mês/ano".
 * Exemplo: "2027-01" -> "janeiro/2027"
 */
export function formatMonthYearSlash(yearMonth: string): string {
  if (!yearMonth) return "";
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth.trim());
  if (!match) return yearMonth;

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const monthName = MESES_PT[monthIdx];
  if (!monthName) return yearMonth;

  return `${monthName}/${year}`;
}

/**
 * Formata número monetário no padrão brasileiro sem símbolo "R$".
 * Exemplo: 2400 -> "2.400,00"
 */
export function formatCurrencyBR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function minutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatDurationLabel(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h${String(m).padStart(2, "0")}`;
}

function buildBreakRange(
  startMinutes: number,
  endMinutes: number,
  breakMinutes: number
): string {
  if (breakMinutes <= 0) return "Sem intervalo";
  const span =
    endMinutes >= startMinutes
      ? endMinutes - startMinutes
      : endMinutes + 1440 - startMinutes;
  const halfBefore = Math.floor((span - breakMinutes) / 2);
  // Arredonda o início do intervalo para múltiplo de 15 minutos quando possível
  const rawStart = startMinutes + halfBefore;
  const roundedStart = Math.round(rawStart / 15) * 15;
  const breakStart =
    roundedStart > startMinutes && roundedStart + breakMinutes < startMinutes + span
      ? roundedStart
      : rawStart;
  const breakEnd = breakStart + breakMinutes;
  return `${minutesToHHMM(breakStart)} às ${minutesToHHMM(breakEnd)}`;
}

/**
 * Monta as linhas padrão da tabela de horários do Termo Aditivo a partir do turno e parâmetros.
 */
export function buildDefaultScheduleRows(
  shift: ShiftDTO | null,
  weeklyHours: number,
  allow8h24: boolean,
  is12x36: boolean
): DocumentScheduleRow[] {
  const safeWeekly =
    Number.isFinite(weeklyHours) && weeklyHours > 0 ? weeklyHours : 42;

  if (is12x36) {
    const startTime = shift?.startTime || "07:00";
    const endTime = shift?.endTime || "19:00";
    const breakMinutes = shift ? shift.breakMinutes : 60;
    const sMin = parseTimeToMinutes(startTime) ?? 420;
    const eMin = parseTimeToMinutes(endTime) ?? 1140;
    return [
      {
        daysLabel: "Escala 12×36 (dias alternados)",
        startTime,
        breakRange: buildBreakRange(sMin, eMin, breakMinutes),
        endTime,
        dailyHoursLabel: "12h00 (inclui descanso)",
      },
    ];
  }

  if (shift) {
    const sMin = parseTimeToMinutes(shift.startTime);
    const eMin = parseTimeToMinutes(shift.endTime);
    if (sMin !== null && eMin !== null) {
      const span = eMin >= sMin ? eMin - sMin : eMin + 1440 - sMin;
      const netMinutes = Math.max(0, span - shift.breakMinutes);
      const breakRange = buildBreakRange(sMin, eMin, shift.breakMinutes);
      const fiveDayTotal = netMinutes * 5;
      const targetWeeklyMinutes = Math.round(safeWeekly * 60);

      if (Math.abs(fiveDayTotal - targetWeeklyMinutes) <= 5 || allow8h24 || safeWeekly <= 40) {
        return [
          {
            daysLabel: "Segunda a sexta-feira",
            startTime: shift.startTime,
            breakRange,
            endTime: shift.endTime,
            dailyHoursLabel: formatDurationLabel(netMinutes),
          },
        ];
      }

      const remaining = targetWeeklyMinutes - fiveDayTotal;
      if (remaining > 0 && remaining <= 480) {
        const satEnd = sMin + remaining;
        return [
          {
            daysLabel: "Segunda a sexta-feira",
            startTime: shift.startTime,
            breakRange,
            endTime: shift.endTime,
            dailyHoursLabel: formatDurationLabel(netMinutes),
          },
          {
            daysLabel: "Sábado",
            startTime: shift.startTime,
            breakRange: remaining > 360 ? buildBreakRange(sMin, satEnd, 60) : remaining > 240 ? "15 min" : "Sem intervalo",
            endTime: minutesToHHMM(satEnd + (remaining > 360 ? 60 : 0)),
            dailyHoursLabel: formatDurationLabel(remaining),
          },
        ];
      }

      return [
        {
          daysLabel: "Segunda a sexta-feira",
          startTime: shift.startTime,
          breakRange,
          endTime: shift.endTime,
          dailyHoursLabel: formatDurationLabel(netMinutes),
        },
      ];
    }
  }

  // Sem turno informado: monta sugestão compatível com o limite semanal
  if (safeWeekly <= 40) {
    return [
      {
        daysLabel: "Segunda a sexta-feira",
        startTime: "08:00",
        breakRange: "12:00 às 13:00",
        endTime: "17:00",
        dailyHoursLabel: "8h00",
      },
    ];
  }

  if (allow8h24 || safeWeekly === 42) {
    if (allow8h24) {
      return [
        {
          daysLabel: "Segunda a sexta-feira",
          startTime: "08:00",
          breakRange: "12:00 às 13:00",
          endTime: "17:24",
          dailyHoursLabel: "8h24",
        },
      ];
    }
    return [
      {
        daysLabel: "Segunda a sexta-feira",
        startTime: "08:00",
        breakRange: "12:00 às 13:00",
        endTime: "17:00",
        dailyHoursLabel: "8h00",
      },
      {
        daysLabel: "Sábado",
        startTime: "08:00",
        breakRange: "Sem intervalo",
        endTime: "10:00",
        dailyHoursLabel: "2h00",
      },
    ];
  }

  // 44h ou outro
  return [
    {
      daysLabel: "Segunda a sexta-feira",
      startTime: "08:00",
      breakRange: "12:00 às 13:00",
      endTime: "17:00",
      dailyHoursLabel: "8h00",
    },
    {
      daysLabel: "Sábado",
      startTime: "08:00",
      breakRange: "Sem intervalo",
      endTime: "12:00",
      dailyHoursLabel: "4h00",
    },
  ];
}
