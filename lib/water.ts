import { localDateFromDate, type LocalDate } from "./dates";

export type WaterEntry = {
  at: number;
  ml: number;
};

/** The local calendar day (YYYY-MM-DD) that `at` falls on in `timeZone`. */
export function localDateFromTimestamp(at: number, timeZone: string): LocalDate {
  return localDateFromDate(new Date(at), timeZone);
}

/** "23:59" for the given epoch in the given timezone. */
export function formatClockTime(at: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  let hour = "00";
  let minute = "00";
  for (const part of parts) {
    if (part.type === "hour") hour = part.value;
    if (part.type === "minute") minute = part.value;
  }
  return `${hour}:${minute}`;
}

export function totalMlOf(entries: WaterEntry[]): number {
  let total = 0;
  for (const entry of entries) {
    total += entry.ml;
  }
  return total;
}

/** How many whole glasses the entries add up to, capped at `waterMax`. */
export function filledGlasses(entries: WaterEntry[], glassMl: number, waterMax: number): number {
  if (!(glassMl > 0)) return 0;
  const total = totalMlOf(entries);
  const whole = Math.floor(total / glassMl);
  return Math.min(whole, waterMax);
}

/** Whether the total has reached the goal (waterGoal glasses at glassMl each). */
export function goalReached(
  totalMl: number,
  waterGoal: number,
  glassMl: number,
): boolean {
  if (!(glassMl > 0) || !(waterGoal > 0)) return false;
  return totalMl >= waterGoal * glassMl;
}

/**
 * Index of the entry that owns glass `glassNo` (1-based): the entry that
 * crosses the glassNo * glassMl mark. Returns -1 when that glass is not
 * filled. `entries` must be ordered by `at`.
 */
export function entryIndexForGlass(
  entries: WaterEntry[],
  glassMl: number,
  glassNo: number,
): number {
  if (!(glassMl > 0) || glassNo <= 0) return -1;
  const target = glassNo * glassMl;
  let cumulative = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const next = cumulative + entries[i].ml;
    if (cumulative < target && next >= target) return i;
    cumulative = next;
  }
  return -1;
}
