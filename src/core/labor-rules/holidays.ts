import type { HolidayItem } from "@/types/domain";
import { addDaysUTC } from "./dates";

const FIXED_NATIONAL_HOLIDAYS: ReadonlyArray<{ mmdd: string; name: string }> = [
  { mmdd: "01-01", name: "Confraternização Universal" },
  { mmdd: "04-21", name: "Tiradentes" },
  { mmdd: "05-01", name: "Dia Mundial do Trabalho" },
  { mmdd: "09-07", name: "Independência do Brasil" },
  { mmdd: "10-12", name: "Nossa Senhora Aparecida" },
  { mmdd: "11-02", name: "Finados" },
  { mmdd: "11-15", name: "Proclamação da República" },
  { mmdd: "11-20", name: "Dia Nacional de Zumbi e da Consciência Negra" },
  { mmdd: "12-25", name: "Natal" },
];

/**
 * Calcula o Domingo de Páscoa (calendário gregoriano) via algoritmo Meeus/Jones/Butcher.
 */
export function computeEasterUTC(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getNationalHolidaysForYear(year: number): HolidayItem[] {
  const fixed: HolidayItem[] = FIXED_NATIONAL_HOLIDAYS.map((h) => ({
    date: `${year}-${h.mmdd}`,
    name: h.name,
    scope: "NACIONAL",
  }));

  const easter = computeEasterUTC(year);
  const goodFriday: HolidayItem = {
    date: addDaysUTC(easter, -2),
    name: "Sexta-feira Santa",
    scope: "NACIONAL",
  };
  const corpusChristi: HolidayItem = {
    date: addDaysUTC(easter, 60),
    name: "Corpus Christi",
    scope: "NACIONAL",
  };

  return [...fixed, goodFriday, corpusChristi].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function getHolidaysForMonth(
  yearMonth: string,
  customHolidays: string[] = [],
  removedHolidays: string[] = [],
): HolidayItem[] {
  const year = Number(yearMonth.split("-")[0]);
  const prefix = `${yearMonth}-`;
  const removedSet = new Set(removedHolidays);

  const byDate = new Map<string, HolidayItem>();
  for (const item of getNationalHolidaysForYear(year)) {
    if (item.date.startsWith(prefix) && !removedSet.has(item.date)) {
      byDate.set(item.date, item);
    }
  }

  for (const customDate of customHolidays) {
    if (
      customDate.startsWith(prefix) &&
      !removedSet.has(customDate) &&
      !byDate.has(customDate)
    ) {
      byDate.set(customDate, {
        date: customDate,
        name: "Feriado Local",
        scope: "CUSTOM",
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function isHolidayDate(
  isoDate: string,
  holidayItems: HolidayItem[],
): boolean {
  return holidayItems.some((item) => item.date === isoDate);
}
