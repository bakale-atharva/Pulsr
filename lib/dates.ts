export type LocalDate = string;

export type DateParts = {
  year: number;
  month: number;
  day: number;
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function isValidParts(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isLocalDate(value: string): value is LocalDate {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  return isValidParts(Number(y), Number(m), Number(d));
}

export function parseLocalDate(value: string): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new RangeError(`Invalid local date: ${value}`);
  }
  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  if (!isValidParts(parts.year, parts.month, parts.day)) {
    throw new RangeError(`Invalid local date: ${value}`);
  }
  return parts;
}

function localDateToUtcMs(value: string): number {
  const { year, month, day } = parseLocalDate(value);
  return Date.UTC(year, month - 1, day);
}

export function localDateFromDate(date: Date, timeZone?: string): LocalDate {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid Date");
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  let year = "";
  let month = "";
  let day = "";
  for (const part of parts) {
    if (part.type === "year") year = part.value;
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = part.value;
  }
  return `${year}-${month}-${day}`;
}

export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  return localDateFromDate(now, timeZone);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const utc = localDateToUtcMs(date) + Math.trunc(days) * DAY_MS;
  const shifted = new Date(utc);
  return formatParts(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
  );
}

export function diffDays(from: LocalDate, to: LocalDate): number {
  return Math.round((localDateToUtcMs(to) - localDateToUtcMs(from)) / DAY_MS);
}

export function eachDate(start: LocalDate, end: LocalDate): LocalDate[] {
  const total = diffDays(start, end);
  if (total < 0) return [];
  const dates: LocalDate[] = [];
  for (let i = 0; i <= total; i += 1) {
    dates.push(addDays(start, i));
  }
  return dates;
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

function utcNoon(date: LocalDate): Date {
  const { year, month, day } = parseLocalDate(date);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function formatShortDate(date: LocalDate): string {
  return SHORT_DATE_FORMATTER.format(utcNoon(date)).toUpperCase();
}

export function weekdayShort(date: LocalDate): string {
  return WEEKDAY_FORMATTER.format(utcNoon(date)).toUpperCase();
}
