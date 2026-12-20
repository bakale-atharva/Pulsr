import { addDays, localDateFromDate, weekdayShort, type LocalDate } from "./dates";

export type SignalBandDay = {
  label?: string;
  input?: number[];
  output?: number[];
};

export type SignalBandTimestamp = {
  at: number;
};

export type SignalBandResult = {
  days: SignalBandDay[];
  inputCount: number;
  outputCount: number;
  totalEvents: number;
  label: string;
};

const SLOTS_PER_DAY = 48;

function slotIndexInTimeZone(at: number, timeZone: string): {
  date: LocalDate;
  slot: number;
} {
  const instant = new Date(at);
  const date = localDateFromDate(instant, timeZone);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === "hour") hour = Number(part.value);
    if (part.type === "minute") minute = Number(part.value);
  }
  const safeHour = Number.isFinite(hour) ? Math.min(23, Math.max(0, hour)) : 0;
  const safeMinute = Number.isFinite(minute) ? Math.min(59, Math.max(0, minute)) : 0;
  const slot = Math.min(
    SLOTS_PER_DAY - 1,
    Math.max(0, safeHour * 2 + (safeMinute >= 30 ? 1 : 0)),
  );
  return { date, slot };
}

/**
 * Builds the 7-day × 48 half-hour slot signal band from real timestamps.
 * Input series = water + meals (3/4 height, 55% opacity).
 * Output series = set logs + cardio logs (full height, 100% opacity).
 */
export function buildSignalBand(args: {
  today: LocalDate;
  timeZone: string;
  waterEntries: ReadonlyArray<SignalBandTimestamp>;
  mealEntries: ReadonlyArray<SignalBandTimestamp>;
  setLogs: ReadonlyArray<SignalBandTimestamp>;
  cardioLogs: ReadonlyArray<SignalBandTimestamp>;
}): SignalBandResult {
  const start = addDays(args.today, -6);
  const dates: LocalDate[] = [];
  const dayByDate = new Map<LocalDate, { input: number[]; output: number[] }>();

  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(start, offset);
    dates.push(date);
    dayByDate.set(date, {
      input: new Array<number>(SLOTS_PER_DAY).fill(0),
      output: new Array<number>(SLOTS_PER_DAY).fill(0),
    });
  }

  let inputCount = 0;
  let outputCount = 0;

  const record = (
    items: ReadonlyArray<SignalBandTimestamp>,
    kind: "input" | "output",
  ) => {
    for (const item of items) {
      if (!Number.isFinite(item.at) || item.at <= 0) continue;
      const { date, slot } = slotIndexInTimeZone(item.at, args.timeZone);
      const bucket = dayByDate.get(date);
      if (!bucket) continue;
      bucket[kind][slot] += 1;
      if (kind === "input") inputCount += 1;
      else outputCount += 1;
    }
  };

  record(args.waterEntries, "input");
  record(args.mealEntries, "input");
  record(args.setLogs, "output");
  record(args.cardioLogs, "output");

  const days: SignalBandDay[] = dates.map((date) => {
    const bucket = dayByDate.get(date)!;
    return {
      label: weekdayShort(date),
      input: bucket.input,
      output: bucket.output,
    };
  });

  const totalEvents = inputCount + outputCount;
  const label =
    totalEvents === 0
      ? "No activity recorded in the last 7 days"
      : `${totalEvents} logged events (${outputCount} training, ${inputCount} water & meals) in the last 7 days`;

  return {
    days,
    inputCount,
    outputCount,
    totalEvents,
    label,
  };
}
