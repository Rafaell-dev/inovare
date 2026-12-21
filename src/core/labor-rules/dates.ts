// Helpers puros de data UTC (sem dependências de React, Prisma ou runtime local).

const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

export function getUTCDayOfWeek(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Dom .. 6=Sáb
}

export function addDaysUTC(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function diffDaysUTC(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function getMonthDays(yearMonth: string): string[] {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const result: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    result.push(`${yearMonth}-${String(d).padStart(2, "0")}`);
  }
  return result;
}

export function getWeekStartMonday(isoDate: string): string {
  const dow = getUTCDayOfWeek(isoDate); // 0=Dom .. 6=Sáb
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysUTC(isoDate, offsetToMonday);
}

export function getWeekEndSunday(isoDate: string): string {
  return addDaysUTC(getWeekStartMonday(isoDate), 6);
}

export function getWeeksEndingInMonth(yearMonth: string): Array<{
  weekStart: string;
  weekEnd: string;
}> {
  const monthDays = getMonthDays(yearMonth);
  const weeks: Array<{ weekStart: string; weekEnd: string }> = [];
  for (const isoDate of monthDays) {
    if (getUTCDayOfWeek(isoDate) === 0) {
      weeks.push({
        weekStart: addDaysUTC(isoDate, -6),
        weekEnd: isoDate,
      });
    }
  }
  return weeks;
}

export function getWeeksTouchingMonth(yearMonth: string): Array<{
  weekStart: string;
  weekEnd: string;
}> {
  const monthDays = getMonthDays(yearMonth);
  if (monthDays.length === 0) return [];
  const firstMonday = getWeekStartMonday(monthDays[0]);
  const lastSunday = getWeekEndSunday(monthDays[monthDays.length - 1]);
  const weeks: Array<{ weekStart: string; weekEnd: string }> = [];
  let cursor = firstMonday;
  while (cursor <= lastSunday) {
    weeks.push({
      weekStart: cursor,
      weekEnd: addDaysUTC(cursor, 6),
    });
    cursor = addDaysUTC(cursor, 7);
  }
  return weeks;
}

export function formatDayMonthBR(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function getWeekdayShort(isoDate: string): string {
  return WEEKDAY_SHORT[getUTCDayOfWeek(isoDate)] ?? "";
}

export function roundMoney(value: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round((safe + Number.EPSILON) * 100) / 100;
}
