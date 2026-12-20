import { addDays, diffDays, type LocalDate } from "../dates";
import { getPlanDay, type PlanDayNumber, type PlanDaySpec } from "./plan";

export type PlanPauseReason = "deload" | "sick" | "travel";

export type PlanPauseSpan = {
  startDate: string;
  endDate: string;
  reason?: PlanPauseReason;
};

export type PlanPosition =
  | {
      date: LocalDate;
      status: "before-start";
      planDay: null;
      planWeek: null;
      phase: 1;
      paused: false;
      activeDays: 0;
    }
  | {
      date: LocalDate;
      status: "paused";
      planDay: null;
      planWeek: null;
      phase: null;
      paused: true;
      activeDays: number;
    }
  | {
      date: LocalDate;
      status: "active";
      planDay: PlanDayNumber;
      planWeek: number;
      phase: 1 | 2;
      paused: false;
      activeDays: number;
    };

export type SessionDisplayStatus =
  | "rest"
  | "planned"
  | "in_progress"
  | "done"
  | "missed";

export type SessionStatusRecord = {
  date: LocalDate;
  status: "active" | "done" | "skipped";
};

export type ScheduleRow = {
  date: LocalDate;
  paused: boolean;
  beforeStart: boolean;
  planDay: PlanDayNumber | null;
  planWeek: number | null;
  phase: 1 | 2 | null;
  spec: PlanDaySpec | null;
  displayStatus: SessionDisplayStatus;
  isToday: boolean;
  isLegDay: boolean;
};

function mergePauseIntervals(
  pauses: ReadonlyArray<PlanPauseSpan>,
): Array<{ start: string; end: string }> {
  if (pauses.length === 0) return [];
  const sorted = [...pauses]
    .filter((p) => p.startDate <= p.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (sorted.length === 0) return [];

  const merged: Array<{ start: string; end: string }> = [
    { start: sorted[0].startDate, end: sorted[0].endDate },
  ];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.startDate <= addDays(prev.end, 1)) {
      if (curr.endDate > prev.end) {
        prev.end = curr.endDate;
      }
    } else {
      merged.push({ start: curr.startDate, end: curr.endDate });
    }
  }
  return merged;
}

export function isDateInPause(
  date: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): PlanPauseSpan | null {
  for (const pause of pauses) {
    if (date >= pause.startDate && date <= pause.endDate) {
      return pause;
    }
  }
  return null;
}

export function countPausedDaysBefore(
  startDate: LocalDate,
  endExclusive: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): number {
  if (endExclusive <= startDate || pauses.length === 0) return 0;
  const lastIncluded = addDays(endExclusive, -1);
  const clipped: PlanPauseSpan[] = [];
  for (const pause of pauses) {
    const startDateClipped =
      pause.startDate > startDate ? pause.startDate : startDate;
    const endDateClipped =
      pause.endDate < lastIncluded ? pause.endDate : lastIncluded;
    if (startDateClipped <= endDateClipped) {
      clipped.push({ startDate: startDateClipped, endDate: endDateClipped });
    }
  }
  const merged = mergePauseIntervals(clipped);
  let total = 0;
  for (const interval of merged) {
    total += diffDays(interval.start, interval.end) + 1;
  }
  return total;
}

export function planPositionForDate(
  planStartDate: LocalDate,
  date: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): PlanPosition {
  if (date < planStartDate) {
    return {
      date,
      status: "before-start",
      planDay: null,
      planWeek: null,
      phase: 1,
      paused: false,
      activeDays: 0,
    };
  }

  const totalDays = diffDays(planStartDate, date);
  const pausedBefore = countPausedDaysBefore(planStartDate, date, pauses);
  const activeDays = Math.max(0, totalDays - pausedBefore);

  if (isDateInPause(date, pauses)) {
    return {
      date,
      status: "paused",
      planDay: null,
      planWeek: null,
      phase: null,
      paused: true,
      activeDays,
    };
  }

  const planDay = ((activeDays % 7) + 1) as PlanDayNumber;
  const planWeek = Math.floor(activeDays / 7) + 1;
  const phase = planWeek <= 3 ? 1 : 2;

  return {
    date,
    status: "active",
    planDay,
    planWeek,
    phase,
    paused: false,
    activeDays,
  };
}

export function resolveDisplayStatus(params: {
  date: LocalDate;
  today: LocalDate;
  position: PlanPosition;
  session?: SessionStatusRecord;
}): SessionDisplayStatus {
  const { date, today, position, session } = params;

  if (position.status !== "active") {
    return "rest";
  }

  const spec = getPlanDay(position.planDay);
  if (session?.status === "done") return "done";
  if (session?.status === "skipped") return "missed";
  if (session?.status === "active") return "in_progress";
  if (spec.isRest) return "rest";
  if (date < today) return "missed";
  return "planned";
}

function buildRow(
  date: LocalDate,
  today: LocalDate,
  planStartDate: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
  sessionMap: Map<LocalDate, SessionStatusRecord>,
): ScheduleRow {
  const position = planPositionForDate(planStartDate, date, pauses);
  const spec =
    position.status === "active" ? getPlanDay(position.planDay) : null;
  const displayStatus = resolveDisplayStatus({
    date,
    today,
    position,
    session: sessionMap.get(date),
  });

  return {
    date,
    paused: position.status === "paused",
    beforeStart: position.status === "before-start",
    planDay: position.planDay,
    planWeek: position.planWeek,
    phase: position.phase,
    spec,
    displayStatus,
    isToday: date === today,
    isLegDay: position.planDay === 2,
  };
}

export function weekDatesForOverview(params: {
  planStartDate: LocalDate;
  today: LocalDate;
  pauses: ReadonlyArray<PlanPauseSpan>;
  sessions: ReadonlyArray<SessionStatusRecord>;
}): {
  todayPosition: PlanPosition;
  rows: ScheduleRow[];
  todayRow: ScheduleRow | null;
  nextSessionRow: ScheduleRow | null;
} {
  const { planStartDate, today, pauses, sessions } = params;
  const sessionMap = new Map(sessions.map((s) => [s.date, s]));
  const todayPosition = planPositionForDate(planStartDate, today, pauses);

  // Anchor to the start of the active planWeek when possible, otherwise planStartDate or today.
  const rows: ScheduleRow[] = [];

  if (todayPosition.status === "before-start") {
    for (let i = 0; i < 7; i += 1) {
      const date = addDays(planStartDate, i);
      rows.push(buildRow(date, today, planStartDate, pauses, sessionMap));
    }
  } else if (todayPosition.status === "paused") {
    // Walk forward up to 21 days from today to show the 7 upcoming scheduled sessions (including today).
    let cursor = today;
    let activeSeen = 0;
    for (let steps = 0; steps < 35 && activeSeen < 7; steps += 1) {
      const row = buildRow(cursor, today, planStartDate, pauses, sessionMap);
      rows.push(row);
      if (!row.paused && !row.beforeStart) {
        activeSeen += 1;
      }
      cursor = addDays(cursor, 1);
    }
  } else {
    const targetWeek = todayPosition.planWeek;
    let startCursor = today;
    // Walk backwards to find Day 1 of targetWeek
    for (let steps = 0; steps < 60; steps += 1) {
      const prev = addDays(startCursor, -1);
      if (prev < planStartDate) break;
      const pos = planPositionForDate(planStartDate, prev, pauses);
      if (pos.status === "active" && pos.planWeek < targetWeek) {
        break;
      }
      startCursor = prev;
    }
    // Trim any leading pause days so we start on Day 1 of targetWeek
    while (startCursor <= today) {
      const pos = planPositionForDate(planStartDate, startCursor, pauses);
      if (pos.status === "active" && pos.planWeek === targetWeek && pos.planDay === 1) {
        break;
      }
      startCursor = addDays(startCursor, 1);
    }

    let cursor = startCursor;
    let activeCount = 0;
    for (let steps = 0; steps < 35 && activeCount < 7; steps += 1) {
      const row = buildRow(cursor, today, planStartDate, pauses, sessionMap);
      rows.push(row);
      if (!row.paused && !row.beforeStart) {
        activeCount += 1;
      }
      cursor = addDays(cursor, 1);
    }
  }

  const todayRow = rows.find((r) => r.isToday) ?? null;

  // Find the next scheduled non-paused session strictly after today (within 35 days).
  let nextSessionRow: ScheduleRow | null = null;
  let probe = addDays(today, 1);
  for (let i = 0; i < 35; i += 1) {
    const row = buildRow(probe, today, planStartDate, pauses, sessionMap);
    if (!row.paused && !row.beforeStart) {
      nextSessionRow = row;
      break;
    }
    probe = addDays(probe, 1);
  }

  return {
    todayPosition,
    rows,
    todayRow,
    nextSessionRow,
  };
}

export function formatPlanPositionKey(position: PlanPosition): string {
  if (position.status === "paused") return "PAUSED";
  if (position.status === "before-start") return "PRE-START";
  const week = String(position.planWeek).padStart(2, "0");
  return `W${week} D${position.planDay}`;
}

export type WeekOffGuidance = {
  level: "none" | "suggest" | "urge";
  weeksSinceBreak: number;
  message: string | null;
};

export function weekOffGuidance(
  planStartDate: LocalDate,
  today: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): WeekOffGuidance {
  if (today < planStartDate) {
    return { level: "none", weeksSinceBreak: 0, message: null };
  }

  const breakPauses = pauses
    .filter(
      (p) =>
        p.endDate < today &&
        (p.reason === "deload" || p.reason === "sick" || p.reason === undefined),
    )
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  const baselineStart =
    breakPauses.length > 0 && breakPauses[0].endDate >= planStartDate
      ? addDays(breakPauses[0].endDate, 1)
      : planStartDate;

  if (today < baselineStart) {
    return { level: "none", weeksSinceBreak: 0, message: null };
  }

  const totalDays = diffDays(baselineStart, today);
  const pausedBefore = countPausedDaysBefore(baselineStart, today, pauses);
  const activeDays = Math.max(0, totalDays - pausedBefore);
  const weeksSinceBreak = Math.floor(activeDays / 7) + 1;

  if (weeksSinceBreak >= 16) {
    return {
      level: "urge",
      weeksSinceBreak,
      message: `Week ${weeksSinceBreak} since your last break: take a full week off now to recover.`,
    };
  }
  if (weeksSinceBreak >= 10) {
    return {
      level: "suggest",
      weeksSinceBreak,
      message: `Week ${weeksSinceBreak} since your last break: consider scheduling a week off (recommended every 10–16 weeks).`,
    };
  }
  return { level: "none", weeksSinceBreak, message: null };
}

export type SleepTrainingNote = {
  level: "caution" | "rest";
  message: string;
};

const SEVEN_HOURS_MIN = 420;

export function sleepTrainingGuidance(
  recentNightsDesc: ReadonlyArray<{ date: LocalDate; asleepMin: number }>,
): SleepTrainingNote | null {
  if (recentNightsDesc.length === 0) return null;
  const sorted = [...recentNightsDesc].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const latest = sorted[0];
  if (!latest || latest.asleepMin >= SEVEN_HOURS_MIN) {
    return null;
  }
  const second = sorted[1];
  if (second && second.asleepMin < SEVEN_HOURS_MIN) {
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
