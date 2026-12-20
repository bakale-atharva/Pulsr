import { addDays, parseLocalDate, type LocalDate } from "./dates";

export type WaterDayTotal = {
  date: LocalDate;
  totalMl: number;
  count: number;
};

/** 0 nothing logged, 1 under half, 2 under three quarters, 3 under goal, 4 goal met. */
export type WaterLevel = 0 | 1 | 2 | 3 | 4;

/** Weeks of history the calendar can show, the current one included. */
export const WATER_HISTORY_WEEKS = 26;

export function waterLevel(totalMl: number, goalMl: number): WaterLevel {
  if (!(totalMl > 0) || !(goalMl > 0)) return 0;
  const share = totalMl / goalMl;
  if (share >= 1) return 4;
  if (share >= 0.75) return 3;
  if (share >= 0.5) return 2;
  return 1;
}

/** The Monday on or before `date`. */
export function mondayOf(date: LocalDate): LocalDate {
  const { year, month, day } = parseLocalDate(date);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** First day of a calendar of `weeks` Monday-first weeks ending with today's. */
export function historyStart(today: LocalDate, weeks: number): LocalDate {
  return addDays(mondayOf(today), -(weeks - 1) * 7);
}

/**
 * Splits consecutive days, starting on a Monday, into weeks. The last week
 * stops at the last day given, so days that haven't happened aren't drawn.
 */
export function toWeeks<T>(days: readonly T[]): T[][] {
  const weeks: T[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}
