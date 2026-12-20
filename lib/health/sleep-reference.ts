import {
  addDays,
  diffDays,
  localDateFromDate,
  parseLocalDate,
  type LocalDate,
} from "../dates";

export type SleepStage = "awake" | "rem" | "light" | "deep";

export type SleepSegmentInput = {
  stage: SleepStage;
  startAt: number;
  endAt: number;
};

export type SleepSource = {
  name: string;
  url: string;
};

export const SLEEP_SOURCES = {
  cdc: {
    name: "CDC",
    url: "https://www.cdc.gov/sleep/about/index.html",
  },
  nhlbi: {
    name: "NHLBI",
    url: "https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep",
  },
  merck: {
    name: "Merck Manual",
    url: "https://www.merckmanuals.com/professional/neurologic-disorders/sleep-and-wakefulness-disorders/approach-to-the-patient-with-a-sleep-or-wakefulness-disorder",
  },
} as const satisfies Record<string, SleepSource>;

export const SLEEP_ESTIMATE_DISCLAIMER =
  "Watch sleep stages are estimates, not a diagnosis.";

export const RECOMMENDED_SLEEP_MIN = 420;
export const ESTIMATED_CYCLE_MIN = 90;

export type StageTypicalRange = {
  stage: "deep" | "rem" | "light";
  label: string;
  minPct: number;
  maxPct: number;
  summary: string;
  source: SleepSource;
};

export const SLEEP_STAGE_TYPICAL_RANGES: Record<
  "deep" | "rem" | "light",
  StageTypicalRange
> = {
  deep: {
    stage: "deep",
    label: "Deep (N3)",
    minPct: 13,
    maxPct: 23,
    summary: "Typical range: 13–23% of time asleep",
    source: SLEEP_SOURCES.merck,
  },
  rem: {
    stage: "rem",
    label: "REM",
    minPct: 20,
    maxPct: 25,
    summary: "Typical range: 20–25% of time asleep",
    source: SLEEP_SOURCES.merck,
  },
  light: {
    stage: "light",
    label: "Light (N1–N2)",
    minPct: 47,
    maxPct: 60,
    summary: "Typical range: 47–60% of time asleep",
    source: SLEEP_SOURCES.merck,
  },
};

export type SleepReferenceItem = {
  id:
    | "total-sleep"
    | "deep"
    | "rem"
    | "light"
    | "cycles"
    | "timing"
    | "wakeups";
  label: string;
  value: string;
  note: string;
  source: SleepSource;
};

export const SLEEP_REFERENCES: ReadonlyArray<SleepReferenceItem> = [
  {
    id: "total-sleep",
    label: "Total sleep (18–60)",
    value: "7 h or more",
    note: "Recommended nightly duration for adults 18–60",
    source: SLEEP_SOURCES.cdc,
  },
  {
    id: "deep",
    label: "Deep (N3)",
    value: "13–23%",
    note: "Typical range (% of time asleep, excluding awake)",
    source: SLEEP_SOURCES.merck,
  },
  {
    id: "rem",
    label: "REM",
    value: "20–25%",
    note: "Typical range (% of time asleep, excluding awake)",
    source: SLEEP_SOURCES.merck,
  },
  {
    id: "light",
    label: "Light (N1–N2)",
    value: "47–60%",
    note: "Typical range (% of time asleep, excluding awake)",
    source: SLEEP_SOURCES.merck,
  },
  {
    id: "cycles",
    label: "Sleep cycles",
    value: "4–6 a night · 80–100 min",
    note: "App cycle count is an estimate (asleep ÷ 90 min)",
    source: SLEEP_SOURCES.nhlbi,
  },
  {
    id: "timing",
    label: "Stage timing",
    value: "Deep early · REM late",
    note: "Deep sleep clusters in early cycles; REM lengthens later",
    source: SLEEP_SOURCES.nhlbi,
  },
  {
    id: "wakeups",
    label: "Wakeups",
    value: "Brief waking is normal",
    note: "Compare only against your own 14-night average",
    source: SLEEP_SOURCES.nhlbi,
  },
];

export function computeAsleepMinutes(stages: {
  deepMin: number;
  lightMin: number;
  remMin: number;
}): number {
  return stages.deepMin + stages.lightMin + stages.remMin;
}

export function computeStagePercentages(stages: {
  deepMin: number;
  lightMin: number;
  remMin: number;
}): {
  asleepMin: number;
  deepPct: number | null;
  lightPct: number | null;
  remPct: number | null;
} {
  const asleepMin = computeAsleepMinutes(stages);
  if (asleepMin <= 0) {
    return { asleepMin: 0, deepPct: null, lightPct: null, remPct: null };
  }
  const round1 = (min: number) => Math.round((min / asleepMin) * 1000) / 10;
  return {
    asleepMin,
    deepPct: round1(stages.deepMin),
    lightPct: round1(stages.lightMin),
    remPct: round1(stages.remMin),
  };
}

export function estimateSleepCycles(asleepMin: number): number {
  if (!Number.isFinite(asleepMin) || asleepMin <= 0) return 0;
  return Math.round((asleepMin / ESTIMATED_CYCLE_MIN) * 10) / 10;
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

/** Waking calendar date (YYYY-MM-DD) in `timeZone` for the night's `endAt`. */
export function wakingDateFromEndAt(
  endAt: number,
  timeZone: string,
): LocalDate {
  if (!Number.isFinite(endAt) || endAt <= 0) {
    throw new RangeError("endAt must be a positive timestamp");
  }
  return localDateFromDate(new Date(endAt), timeZone);
}

const VALID_STAGES = new Set<SleepStage>(["awake", "rem", "light", "deep"]);

export function validateAndSortSleepNight(input: {
  startAt: number;
  endAt: number;
  deepMin: number;
  lightMin: number;
  remMin: number;
  awakeMin: number;
  wakeups: number;
  segments: ReadonlyArray<SleepSegmentInput>;
}): SleepSegmentInput[] {
  if (!Number.isFinite(input.startAt) || input.startAt <= 0) {
    throw new Error("Sleep start time must be a valid timestamp");
  }
  if (!Number.isFinite(input.endAt) || input.endAt <= 0) {
    throw new Error("Sleep end time must be a valid timestamp");
  }
  if (input.endAt <= input.startAt) {
    throw new Error("Sleep end time must be after start time");
  }

  for (const [label, value] of [
    ["Deep minutes", input.deepMin],
    ["Light minutes", input.lightMin],
    ["REM minutes", input.remMin],
    ["Awake minutes", input.awakeMin],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`${label} must be 0 or greater`);
    }
  }

  if (
    !Number.isFinite(input.wakeups) ||
    input.wakeups < 0 ||
    !Number.isInteger(input.wakeups)
  ) {
    throw new Error("Wakeups must be a whole number 0 or greater");
  }

  const sorted: SleepSegmentInput[] = input.segments.map((segment) => {
    if (!VALID_STAGES.has(segment.stage)) {
      throw new Error("Invalid sleep stage in segment");
    }
    if (
      !Number.isFinite(segment.startAt) ||
      !Number.isFinite(segment.endAt) ||
      segment.endAt <= segment.startAt
    ) {
      throw new Error("Each segment's end time must be after its start time");
    }
    if (segment.startAt < input.startAt || segment.endAt > input.endAt) {
      throw new Error(
        "Each segment must fall within the sleep start and end times",
      );
    }
    return {
      stage: segment.stage,
      startAt: segment.startAt,
      endAt: segment.endAt,
    };
  });

  sorted.sort((a, b) => a.startAt - b.startAt || a.endAt - b.endAt);

  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].startAt < sorted[i - 1].endAt) {
      throw new Error("Sleep segments cannot overlap");
    }
  }

  return sorted;
}

function localClockParts(
  epochMs: number,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(epochMs));

  const map: Record<string, number> = {};
  for (const part of parts) {
    if (
      part.type === "year" ||
      part.type === "month" ||
      part.type === "day" ||
      part.type === "hour" ||
      part.type === "minute"
    ) {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
  };
}

export function epochMsToLocalDateTime(
  epochMs: number,
  timeZone: string,
): { date: LocalDate; time: string } {
  const p = localClockParts(epochMs, timeZone);
  const date = `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  const time = `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  return { date, time };
}

export function localDateTimeToEpochMs(
  date: LocalDate,
  time: string,
  timeZone: string,
): number {
  const { year, month, day } = parseLocalDate(date);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!timeMatch) {
    throw new RangeError(`Invalid time: ${time}`);
  }
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new RangeError(`Invalid time: ${time}`);
  }

  const targetUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = targetUtc;

  for (let i = 0; i < 3; i += 1) {
    const actual = localClockParts(guess, timeZone);
    const actualUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      0,
      0,
    );
    const diff = targetUtc - actualUtc;
    if (diff === 0) break;
    guess += diff;
  }

  return guess;
}

/**
 * Bedtime expressed as minutes from midnight (-720 to +719) in `timeZone`.
 * e.g. 23:40 -> -20, 00:15 -> +15, 01:00 -> +60.
 */
export function bedtimeOffsetMinutes(
  startAt: number,
  timeZone: string,
): number {
  const { hour, minute } = localClockParts(startAt, timeZone);
  const total = hour * 60 + minute;
  return hour >= 12 ? total - 1440 : total;
}

export function formatBedtimeOffset(offsetMin: number): string {
  const wrapped = ((Math.round(offsetMin) % 1440) + 1440) % 1440;
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export type BedtimeRegularitySummary = {
  count: number;
  avgOffsetMin: number;
  avgBedtime: string;
  earliestOffsetMin: number;
  earliestBedtime: string;
  latestOffsetMin: number;
  latestBedtime: string;
  spreadStdDevMin: number;
  points: Array<{
    date: LocalDate;
    offsetMin: number;
    bedtime: string;
  }>;
};

export function summarizeBedtimeRegularity(
  nights: ReadonlyArray<{ date: LocalDate; startAt: number }>,
  timeZone: string,
): BedtimeRegularitySummary | null {
  if (nights.length === 0) return null;

  const points = [...nights]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((night) => {
      const offsetMin = bedtimeOffsetMinutes(night.startAt, timeZone);
      return {
        date: night.date,
        offsetMin,
        bedtime: formatBedtimeOffset(offsetMin),
      };
    });

  const offsets = points.map((p) => p.offsetMin);
  const sum = offsets.reduce((acc, v) => acc + v, 0);
  const avgOffsetMin = Math.round(sum / offsets.length);
  const variance =
    offsets.reduce((acc, v) => acc + (v - avgOffsetMin) ** 2, 0) /
    offsets.length;
  const spreadStdDevMin = Math.round(Math.sqrt(variance));
  const earliestOffsetMin = Math.min(...offsets);
  const latestOffsetMin = Math.max(...offsets);

  return {
    count: points.length,
    avgOffsetMin,
    avgBedtime: formatBedtimeOffset(avgOffsetMin),
    earliestOffsetMin,
    earliestBedtime: formatBedtimeOffset(earliestOffsetMin),
    latestOffsetMin,
    latestBedtime: formatBedtimeOffset(latestOffsetMin),
    spreadStdDevMin,
    points,
  };
}

export function averageWakeups(
  nights: ReadonlyArray<{ wakeups: number }>,
): number | null {
  if (nights.length === 0) return null;
  const total = nights.reduce((sum, n) => sum + n.wakeups, 0);
  return Math.round((total / nights.length) * 10) / 10;
}

export type SleepTrainingNote = {
  level: "caution" | "rest";
  message: string;
};

/**
 * Short-sleep rule (section 6.7):
 * - One short night (< 7 h) -> "Train, but don't go all-out."
 * - Two or more consecutive short nights in a row -> "Walk or stretch today."
 */
export function sleepTrainingGuidance(
  recentNightsDesc: ReadonlyArray<{ date: LocalDate; asleepMin: number }>,
): SleepTrainingNote | null {
  if (recentNightsDesc.length === 0) return null;
  const sorted = [...recentNightsDesc].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const latest = sorted[0];
  if (!latest || latest.asleepMin >= RECOMMENDED_SLEEP_MIN) {
    return null;
  }
  const second = sorted[1];
  if (
    second &&
    diffDays(second.date, latest.date) === 1 &&
    second.asleepMin < RECOMMENDED_SLEEP_MIN
  ) {
    return {
      level: "rest",
      message: "Walk or stretch today.",
    };
  }
  return {
    level: "caution",
    message: "Train, but don't go all-out.",
  };
}

/**
 * Resolves a local `HH:MM` clock string to an epoch timestamp inside `[nightStartAt, nightEndAt]`
 * (checking the night's start calendar date and waking calendar date in `timeZone`).
 */
export function resolveClockTimeInNight(
  time: string,
  nightStartAt: number,
  nightEndAt: number,
  timeZone: string,
): number {
  const startLocal = epochMsToLocalDateTime(nightStartAt, timeZone).date;
  const endLocal = epochMsToLocalDateTime(nightEndAt, timeZone).date;
  const candidates = Array.from(
    new Set([startLocal, addDays(startLocal, 1), endLocal]),
  ).map((d) => localDateTimeToEpochMs(d, time, timeZone));

  const inside = candidates.find(
    (ms) => ms >= nightStartAt && ms <= nightEndAt,
  );
  if (inside !== undefined) return inside;

  // Fallback to closest candidate to midpoint so validation can report bounds cleanly.
  const mid = (nightStartAt + nightEndAt) / 2;
  return candidates.reduce((best, cur) =>
    Math.abs(cur - mid) < Math.abs(best - mid) ? cur : best,
  );
}

/** Sums segment durations (in whole minutes) per stage and counts awake blocks. */
export function summarizeSegments(
  segments: ReadonlyArray<SleepSegmentInput>,
): {
  deepMin: number;
  lightMin: number;
  remMin: number;
  awakeMin: number;
  wakeups: number;
} {
  let deepMs = 0;
  let lightMs = 0;
  let remMs = 0;
  let awakeMs = 0;
  let wakeups = 0;

  for (const seg of segments) {
    const span = Math.max(0, seg.endAt - seg.startAt);
    if (seg.stage === "deep") deepMs += span;
    else if (seg.stage === "light") lightMs += span;
    else if (seg.stage === "rem") remMs += span;
    else {
      awakeMs += span;
      wakeups += 1;
    }
  }

  return {
    deepMin: Math.round(deepMs / 60_000),
    lightMin: Math.round(lightMs / 60_000),
    remMin: Math.round(remMs / 60_000),
    awakeMin: Math.round(awakeMs / 60_000),
    wakeups,
  };
}

/** Indices of segments that overlap with another segment. */
export function findOverlappingSegmentIndices(
  segments: ReadonlyArray<SleepSegmentInput>,
): Set<number> {
  const overlapping = new Set<number>();
  for (let i = 0; i < segments.length; i += 1) {
    for (let j = i + 1; j < segments.length; j += 1) {
      const a = segments[i];
      const b = segments[j];
      if (a.startAt < b.endAt && b.startAt < a.endAt) {
        overlapping.add(i);
        overlapping.add(j);
      }
    }
  }
  return overlapping;
}

