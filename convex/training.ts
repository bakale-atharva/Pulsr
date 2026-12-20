import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { addDays, diffDays, eachDate, isLocalDate } from "../lib/dates";
import { ageOn, heartRateZones } from "../lib/health/heart-rate";
import {
  TRAINING_EXERCISES,
  exercisesForDay,
  getPlanDay,
  type ExerciseDefinition,
} from "../lib/training/plan";
import {
  evaluateExerciseProgression,
  type HistoricalExerciseSession,
  type LoggedSetInput,
} from "../lib/training/progression";
import {
  planPositionForDate,
  resolveDisplayStatus,
  sleepTrainingGuidance,
  weekDatesForOverview,
  weekOffGuidance,
  type SessionDisplayStatus,
} from "../lib/training/schedule";

const MAX_RANGE_DAYS = 366;

type DbCtx = QueryCtx | MutationCtx;

const pauseReasonValidator = v.union(
  v.literal("deload"),
  v.literal("sick"),
  v.literal("travel"),
);

async function requireProfile(ctx: DbCtx): Promise<{
  userId: string;
  profile: Doc<"profiles">;
}> {
  const userId = await requireUser(ctx);
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!profile) {
    throw new ConvexError("Set up your profile first");
  }
  return { userId, profile };
}

function assertValidDate(date: string, label = "date") {
  if (!isLocalDate(date)) {
    throw new ConvexError(`Enter a valid ${label} (YYYY-MM-DD)`);
  }
}

async function getSessionForDate(
  ctx: DbCtx,
  userId: string,
  date: string,
): Promise<Doc<"workoutSessions"> | null> {
  const rows = await ctx.db
    .query("workoutSessions")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .take(2);
  return rows[0] ?? null;
}

async function ensureSessionForDate(
  ctx: MutationCtx,
  userId: string,
  profile: Doc<"profiles">,
  date: string,
  startedAt: number,
): Promise<Doc<"workoutSessions">> {
  const existing = await getSessionForDate(ctx, userId, date);
  if (existing) return existing;

  const pauses = await ctx.db
    .query("planPauses")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const position = planPositionForDate(profile.planStartDate, date, pauses);
  if (position.status !== "active") {
    throw new ConvexError(
      position.status === "paused"
        ? "This date is inside a scheduled pause"
        : "This date is before your plan start date",
    );
  }
  const spec = getPlanDay(position.planDay);
  const id = await ctx.db.insert("workoutSessions", {
    userId,
    date,
    planDay: position.planDay,
    kind: spec.kind,
    status: "active",
    startedAt,
    mobility: [],
  });
  const created = await ctx.db.get("workoutSessions", id);
  if (!created) {
    throw new ConvexError("Could not create workout session");
  }
  return created;
}

function safeAgeOn(birthDate: string, date: string): number {
  if (date < birthDate) return 0;
  return ageOn(birthDate, date);
}

function consistencyLevel(status: SessionDisplayStatus): 0 | 1 | 2 | 3 | 4 {
  switch (status) {
    case "done":
      return 4;
    case "in_progress":
      return 3;
    case "planned":
      return 1;
    case "rest":
      return 2;
    case "missed":
      return 0;
  }
}

export const overview = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    assertValidDate(args.today, "today");
    const { userId, profile } = await requireProfile(ctx);

    const lookbackStart = addDays(args.today, -35);
    const lookaheadEnd = addDays(args.today, 35);

    const [pauses, sessions, recentSleep, vitals, weights] = await Promise.all([
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("workoutSessions")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", lookbackStart)
            .lte("date", lookaheadEnd),
        )
        .collect(),
      ctx.db
        .query("sleepNights")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", addDays(args.today, -2))
            .lte("date", args.today),
        )
        .collect(),
      ctx.db
        .query("dailyVitals")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", lookbackStart)
            .lte("date", args.today),
        )
        .collect(),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .order("desc")
        .take(30),
    ]);

    const week = weekDatesForOverview({
      planStartDate: profile.planStartDate,
      today: args.today,
      pauses,
      sessions: sessions.map((s) => ({ date: s.date, status: s.status })),
    });

    const weekDatesSet = new Set(week.rows.map((r) => r.date));
    const vitalsByDate = new Map(vitals.map((v) => [v.date, v]));

    let stepsSum = 0;
    let stepsCount = 0;
    for (const row of week.rows) {
      if (row.date > args.today) continue;
      const vRow = vitalsByDate.get(row.date);
      if (vRow?.steps != null) {
        stepsSum += vRow.steps;
        stepsCount += 1;
      }
    }

    let sessionsDone = 0;
    let sessionsMissed = 0;
    let sessionsRemaining = 0;
    for (const row of week.rows) {
      if (row.paused || row.beforeStart || row.spec?.isRest) continue;
      if (row.displayStatus === "done") sessionsDone += 1;
      else if (row.displayStatus === "missed") sessionsMissed += 1;
      else sessionsRemaining += 1;
    }

    const latestWeightDoc = weights[0] ?? null;
    const latestWeightKg = latestWeightDoc?.kg ?? profile.weightKg;

    const age = safeAgeOn(profile.birthDate, args.today);
    const zones = heartRateZones(age, profile.hrFormula);
    const breakGuidance = weekOffGuidance(
      profile.planStartDate,
      args.today,
      pauses,
    );
    const sleepNote = sleepTrainingGuidance(
      recentSleep.map((n) => ({
        date: n.date,
        asleepMin: n.deepMin + n.lightMin + n.remMin,
      })),
    );

    const sortedPauses = [...pauses].sort((a, b) =>
      b.startDate.localeCompare(a.startDate),
    );

    return {
      today: args.today,
      todayPosition: week.todayPosition,
      rows: week.rows,
      todayRow: week.todayRow,
      nextSessionRow: week.nextSessionRow,
      age,
      zones,
      breakGuidance,
      sleepNote,
      pauses: sortedPauses,
      weeklyCheck: {
        avgSteps: stepsCount > 0 ? Math.round(stepsSum / stepsCount) : null,
        stepsDays: stepsCount,
        sessionsDone,
        sessionsMissed,
        sessionsRemaining,
        latestWeightKg,
        latestWeightDate: latestWeightDoc?.date ?? null,
      },
    };
  },
});

export const day = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    const { userId, profile } = await requireProfile(ctx);

    const historyStart = addDays(args.date, -180);
    const prevDateEnd = addDays(args.date, -1);

    const [pauses, session, todaySetLogs, todayCardioLogs, recentSleep] =
      await Promise.all([
        ctx.db
          .query("planPauses")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        getSessionForDate(ctx, userId, args.date),
        ctx.db
          .query("setLogs")
          .withIndex("by_user_date", (q) =>
            q.eq("userId", userId).eq("date", args.date),
          )
          .collect(),
        ctx.db
          .query("cardioLogs")
          .withIndex("by_user_date", (q) =>
            q.eq("userId", userId).eq("date", args.date),
          )
          .collect(),
        ctx.db
          .query("sleepNights")
          .withIndex("by_user_date", (q) =>
            q
              .eq("userId", userId)
              .gte("date", addDays(args.date, -2))
              .lte("date", args.date),
          )
          .collect(),
      ]);

    const position = planPositionForDate(
      profile.planStartDate,
      args.date,
      pauses,
    );
    const daySpec =
      position.status === "active" ? getPlanDay(position.planDay) : null;
    const age = safeAgeOn(profile.birthDate, args.date);
    const zones = heartRateZones(age, profile.hrFormula);
    const sleepNote = sleepTrainingGuidance(
      recentSleep.map((n) => ({
        date: n.date,
        asleepMin: n.deepMin + n.lightMin + n.remMin,
      })),
    );

    todaySetLogs.sort((a, b) => a.at - b.at || a.setNo - b.setNo);
    todayCardioLogs.sort((a, b) => a.at - b.at);

    const dayExercises: ExerciseDefinition[] =
      daySpec && daySpec.category === "lift"
        ? exercisesForDay(daySpec.planDay)
        : [];

    let exercisesWithProgression: Array<{
      exercise: ExerciseDefinition;
      logs: Doc<"setLogs">[];
      progression: ReturnType<typeof evaluateExerciseProgression>;
    }> = [];

    if (dayExercises.length > 0 && position.status === "active") {
      const exerciseIds = new Set(dayExercises.map((e) => e.id));
      const priorLogs =
        prevDateEnd >= historyStart
          ? await ctx.db
              .query("setLogs")
              .withIndex("by_user_date", (q) =>
                q
                  .eq("userId", userId)
                  .gte("date", historyStart)
                  .lte("date", prevDateEnd),
              )
              .collect()
          : [];

      const byExerciseDate = new Map<string, Map<string, LoggedSetInput[]>>();
      for (const log of priorLogs) {
        if (!exerciseIds.has(log.exerciseId)) continue;
        let dateMap = byExerciseDate.get(log.exerciseId);
        if (!dateMap) {
          dateMap = new Map();
          byExerciseDate.set(log.exerciseId, dateMap);
        }
        let list = dateMap.get(log.date);
        if (!list) {
          list = [];
          dateMap.set(log.date, list);
        }
        list.push({
          variation: log.variation,
          weightKg: log.weightKg,
          reps: log.reps,
          warmup: log.warmup,
          painful: log.painful,
        });
      }

      exercisesWithProgression = dayExercises.map((exercise) => {
        const logs = todaySetLogs.filter((l) => l.exerciseId === exercise.id);
        const dateMap = byExerciseDate.get(exercise.id);
        const previousSessions: HistoricalExerciseSession[] = dateMap
          ? [...dateMap.entries()].map(([date, sets]) => ({ date, sets }))
          : [];

        const progression = evaluateExerciseProgression({
          exercise,
          phase: position.phase,
          todayLogs: logs.map((l) => ({
            variation: l.variation,
            weightKg: l.weightKg,
            reps: l.reps,
            warmup: l.warmup,
            painful: l.painful,
          })),
          previousSessions,
        });

        return { exercise, logs, progression };
      });
    }

    return {
      date: args.date,
      position,
      daySpec,
      session,
      setLogs: todaySetLogs,
      cardioLogs: todayCardioLogs,
      age,
      zones,
      sleepNote,
      exercisesWithProgression,
    };
  },
});

export const history = query({
  args: {
    startDate: v.string(),
    endDate: v.string(),
    today: v.string(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.startDate, "startDate");
    assertValidDate(args.endDate, "endDate");
    assertValidDate(args.today, "today");
    if (args.startDate > args.endDate) {
      throw new ConvexError("startDate must not be after endDate");
    }
    if (diffDays(args.startDate, args.endDate) > MAX_RANGE_DAYS) {
      throw new ConvexError("Range is too long");
    }

    const { userId, profile } = await requireProfile(ctx);

    const [pauses, sessions, setLogs, cardioLogs] = await Promise.all([
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("workoutSessions")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
      ctx.db
        .query("setLogs")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
      ctx.db
        .query("cardioLogs")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
    ]);

    const sessionMap = new Map(sessions.map((s) => [s.date, s]));
    const consistency = eachDate(args.startDate, args.endDate).map((date) => {
      const position = planPositionForDate(profile.planStartDate, date, pauses);
      const session = sessionMap.get(date);
      const displayStatus =
        date > args.today && position.status === "active"
          ? getPlanDay(position.planDay).isRest
            ? ("rest" as const)
            : ("planned" as const)
          : resolveDisplayStatus({
              date,
              today: args.today,
              position,
              session: session
                ? { date: session.date, status: session.status }
                : undefined,
            });

      return {
        date,
        planDay: position.planDay,
        paused: position.paused,
        displayStatus,
        level:
          date > args.today || position.status === "before-start"
            ? 0
            : consistencyLevel(displayStatus),
      };
    });

    // Aggregate non-warmup work sets per exerciseId per date.
    const exerciseMap = new Map<
      string,
      Map<
        string,
        {
          date: string;
          totalReps: number;
          bestReps: number;
          setsCount: number;
          maxWeightKg: number | null;
          variation: string;
        }
      >
    >();

    for (const log of setLogs) {
      if (log.warmup) continue;
      let dateMap = exerciseMap.get(log.exerciseId);
      if (!dateMap) {
        dateMap = new Map();
        exerciseMap.set(log.exerciseId, dateMap);
      }
      const existing = dateMap.get(log.date);
      if (!existing) {
        dateMap.set(log.date, {
          date: log.date,
          totalReps: log.reps,
          bestReps: log.reps,
          setsCount: 1,
          maxWeightKg: log.weightKg ?? null,
          variation: log.variation,
        });
      } else {
        existing.totalReps += log.reps;
        if (log.reps > existing.bestReps) existing.bestReps = log.reps;
        existing.setsCount += 1;
        if (
          log.weightKg !== undefined &&
          (existing.maxWeightKg === null || log.weightKg > existing.maxWeightKg)
        ) {
          existing.maxWeightKg = log.weightKg;
        }
        existing.variation = log.variation;
      }
    }

    const exerciseSeries: Record<
      string,
      Array<{
        date: string;
        totalReps: number;
        bestReps: number;
        setsCount: number;
        maxWeightKg: number | null;
        variation: string;
      }>
    > = {};

    for (const [exerciseId, dateMap] of exerciseMap.entries()) {
      exerciseSeries[exerciseId] = [...dateMap.values()].sort((a, b) =>
        a.date.localeCompare(b.date),
      );
    }

    const sortedCardio = [...cardioLogs].sort(
      (a, b) => a.date.localeCompare(b.date) || a.at - b.at,
    );

    return {
      consistency,
      exerciseSeries,
      cardioLogs: sortedCardio,
    };
  },
});

export const startOrResumeSession = mutation({
  args: {
    date: v.string(),
    startedAt: v.number(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.startedAt) || args.startedAt <= 0) {
      throw new ConvexError("startedAt must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.startedAt,
    );
    if (session.status !== "active") {
      await ctx.db.patch("workoutSessions", session._id, {
        status: "active",
        endedAt: undefined,
      });
      return await ctx.db.get("workoutSessions", session._id);
    }
    return session;
  },
});

export const completeSession = mutation({
  args: {
    date: v.string(),
    endedAt: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.endedAt) || args.endedAt <= 0) {
      throw new ConvexError("endedAt must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.endedAt,
    );
    await ctx.db.patch("workoutSessions", session._id, {
      status: "done",
      endedAt: args.endedAt,
      ...(args.notes === undefined
        ? {}
        : { notes: args.notes.trim() || undefined }),
    });
    return await ctx.db.get("workoutSessions", session._id);
  },
});

export const skipSession = mutation({
  args: {
    date: v.string(),
    at: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.at,
    );
    await ctx.db.patch("workoutSessions", session._id, {
      status: "skipped",
      endedAt: args.at,
      ...(args.notes === undefined
        ? {}
        : { notes: args.notes.trim() || undefined }),
    });
    return await ctx.db.get("workoutSessions", session._id);
  },
});

export const toggleMobility = mutation({
  args: {
    date: v.string(),
    movementId: v.string(),
    at: v.number(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.at,
    );
    const exists = session.mobility.includes(args.movementId);
    const mobility = exists
      ? session.mobility.filter((m) => m !== args.movementId)
      : [...session.mobility, args.movementId];
    await ctx.db.patch("workoutSessions", session._id, { mobility });
    return await ctx.db.get("workoutSessions", session._id);
  },
});

export const updateSessionNotes = mutation({
  args: {
    date: v.string(),
    at: v.number(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.at,
    );
    const trimmed = args.notes.trim();
    await ctx.db.patch("workoutSessions", session._id, {
      notes: trimmed.length > 0 ? trimmed : undefined,
    });
    return await ctx.db.get("workoutSessions", session._id);
  },
});

export const logSet = mutation({
  args: {
    date: v.string(),
    at: v.number(),
    exerciseId: v.string(),
    variation: v.string(),
    weightKg: v.optional(v.number()),
    reps: v.number(),
    warmup: v.boolean(),
    toFailure: v.boolean(),
    painful: v.boolean(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    if (!TRAINING_EXERCISES.some((e) => e.id === args.exerciseId)) {
      throw new ConvexError("Unknown exercise");
    }
    const variation = args.variation.trim();
    if (!variation) {
      throw new ConvexError("Enter a variation");
    }
    if (!Number.isFinite(args.reps) || args.reps <= 0 || args.reps > 200) {
      throw new ConvexError("Reps must be between 1 and 200");
    }
    if (
      args.weightKg !== undefined &&
      (!Number.isFinite(args.weightKg) || args.weightKg < 0 || args.weightKg > 500)
    ) {
      throw new ConvexError("Weight must be 0 kg or higher");
    }

    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.at,
    );

    const existingSets = await ctx.db
      .query("setLogs")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", args.date),
      )
      .collect();

    const matching = existingSets.filter(
      (s) => s.exerciseId === args.exerciseId && s.warmup === args.warmup,
    );
    const nextSetNo =
      matching.reduce((max, s) => (s.setNo > max ? s.setNo : max), 0) + 1;

    const id = await ctx.db.insert("setLogs", {
      userId,
      sessionId: session._id,
      date: args.date,
      at: args.at,
      exerciseId: args.exerciseId,
      variation,
      ...(args.weightKg === undefined ? {} : { weightKg: args.weightKg }),
      setNo: nextSetNo,
      reps: Math.round(args.reps),
      warmup: args.warmup,
      toFailure: args.toFailure,
      painful: args.painful,
    });
    return await ctx.db.get("setLogs", id);
  },
});

export const removeSet = mutation({
  args: { id: v.id("setLogs") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("setLogs", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("setLogs", args.id);
    return existing;
  },
});

export const logCardio = mutation({
  args: {
    date: v.string(),
    at: v.number(),
    activity: v.string(),
    minutes: v.number(),
    avgHr: v.optional(v.number()),
    peakHr: v.optional(v.number()),
    rounds: v.optional(v.number()),
    mileSeconds: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    const activity = args.activity.trim();
    if (!activity) {
      throw new ConvexError("Enter an activity");
    }
    if (!Number.isFinite(args.minutes) || args.minutes <= 0 || args.minutes > 600) {
      throw new ConvexError("Minutes must be greater than 0");
    }
    if (
      args.avgHr !== undefined &&
      (!Number.isFinite(args.avgHr) || args.avgHr < 30 || args.avgHr > 240)
    ) {
      throw new ConvexError("Average HR must be between 30 and 240");
    }
    if (
      args.peakHr !== undefined &&
      (!Number.isFinite(args.peakHr) || args.peakHr < 30 || args.peakHr > 240)
    ) {
      throw new ConvexError("Peak HR must be between 30 and 240");
    }
    if (
      args.rounds !== undefined &&
      (!Number.isFinite(args.rounds) || args.rounds <= 0 || args.rounds > 100)
    ) {
      throw new ConvexError("Rounds must be greater than 0");
    }
    if (
      args.mileSeconds !== undefined &&
      (!Number.isFinite(args.mileSeconds) || args.mileSeconds <= 0)
    ) {
      throw new ConvexError("Mile time must be greater than 0");
    }

    const { userId, profile } = await requireProfile(ctx);
    const session = await ensureSessionForDate(
      ctx,
      userId,
      profile,
      args.date,
      args.at,
    );

    const id = await ctx.db.insert("cardioLogs", {
      userId,
      sessionId: session._id,
      date: args.date,
      at: args.at,
      activity,
      minutes: args.minutes,
      ...(args.avgHr === undefined ? {} : { avgHr: Math.round(args.avgHr) }),
      ...(args.peakHr === undefined ? {} : { peakHr: Math.round(args.peakHr) }),
      ...(args.rounds === undefined ? {} : { rounds: Math.round(args.rounds) }),
      ...(args.mileSeconds === undefined
        ? {}
        : { mileSeconds: Math.round(args.mileSeconds) }),
    });
    return await ctx.db.get("cardioLogs", id);
  },
});

export const removeCardio = mutation({
  args: { id: v.id("cardioLogs") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("cardioLogs", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("cardioLogs", args.id);
    return existing;
  },
});

export const addPause = mutation({
  args: {
    startDate: v.string(),
    endDate: v.string(),
    reason: pauseReasonValidator,
  },
  handler: async (ctx, args) => {
    assertValidDate(args.startDate, "startDate");
    assertValidDate(args.endDate, "endDate");
    if (args.startDate > args.endDate) {
      throw new ConvexError("Pause start date must not be after end date");
    }
    if (diffDays(args.startDate, args.endDate) > 90) {
      throw new ConvexError("Pause cannot exceed 90 days");
    }
    const { userId } = await requireProfile(ctx);
    const id = await ctx.db.insert("planPauses", {
      userId,
      startDate: args.startDate,
      endDate: args.endDate,
      reason: args.reason,
    });
    return await ctx.db.get("planPauses", id);
  },
});

export const removePause = mutation({
  args: { id: v.id("planPauses") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("planPauses", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("planPauses", args.id);
    return existing;
  },
});

export type SessionId = Id<"workoutSessions">;
