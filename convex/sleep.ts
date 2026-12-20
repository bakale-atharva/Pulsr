import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { sleepStageValidator, sourceValidator } from "./lib/validators";
import { addDays, diffDays, isLocalDate } from "../lib/dates";
import {
  averageWakeups,
  computeAsleepMinutes,
  sleepTrainingGuidance,
  validateAndSortSleepNight,
  wakingDateFromEndAt,
} from "../lib/health/sleep-reference";

const MAX_RANGE_DAYS = 366;

type DbCtx = QueryCtx | MutationCtx;

const segmentValidator = v.object({
  stage: sleepStageValidator,
  startAt: v.number(),
  endAt: v.number(),
});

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

async function getNightByDate(
  ctx: DbCtx,
  userId: string,
  date: string,
): Promise<Doc<"sleepNights"> | null> {
  const rows = await ctx.db
    .query("sleepNights")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .take(2);
  return rows[0] ?? null;
}

export const save = mutation({
  args: {
    id: v.optional(v.id("sleepNights")),
    startAt: v.number(),
    endAt: v.number(),
    deepMin: v.number(),
    lightMin: v.number(),
    remMin: v.number(),
    awakeMin: v.number(),
    wakeups: v.number(),
    segments: v.array(segmentValidator),
    source: v.optional(sourceValidator),
    screenshotId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireProfile(ctx);

    let sortedSegments;
    try {
      sortedSegments = validateAndSortSleepNight({
        startAt: args.startAt,
        endAt: args.endAt,
        deepMin: args.deepMin,
        lightMin: args.lightMin,
        remMin: args.remMin,
        awakeMin: args.awakeMin,
        wakeups: args.wakeups,
        segments: args.segments,
      });
    } catch (error) {
      throw new ConvexError(
        error instanceof Error ? error.message : "Invalid sleep night",
      );
    }

    const date = wakingDateFromEndAt(args.endAt, profile.timeZone);
    const source = args.source ?? "manual";

    if (args.id) {
      const existing = await ctx.db.get("sleepNights", args.id);
      if (!existing || existing.userId !== userId) {
        throw new ConvexError("Not found");
      }
      if (date !== existing.date) {
        const collision = await getNightByDate(ctx, userId, date);
        if (collision && collision._id !== args.id) {
          throw new ConvexError(`A sleep night is already logged for ${date}`);
        }
      }
      await ctx.db.patch("sleepNights", args.id, {
        date,
        startAt: args.startAt,
        endAt: args.endAt,
        deepMin: args.deepMin,
        lightMin: args.lightMin,
        remMin: args.remMin,
        awakeMin: args.awakeMin,
        wakeups: args.wakeups,
        segments: sortedSegments,
        source,
        ...(args.screenshotId !== undefined
          ? { screenshotId: args.screenshotId }
          : {}),
      });
      return await ctx.db.get("sleepNights", args.id);
    }

    const existingForDate = await getNightByDate(ctx, userId, date);
    if (existingForDate) {
      await ctx.db.patch("sleepNights", existingForDate._id, {
        startAt: args.startAt,
        endAt: args.endAt,
        deepMin: args.deepMin,
        lightMin: args.lightMin,
        remMin: args.remMin,
        awakeMin: args.awakeMin,
        wakeups: args.wakeups,
        segments: sortedSegments,
        source,
        ...(args.screenshotId !== undefined
          ? { screenshotId: args.screenshotId }
          : {}),
      });
      return await ctx.db.get("sleepNights", existingForDate._id);
    }

    const id = await ctx.db.insert("sleepNights", {
      userId,
      date,
      startAt: args.startAt,
      endAt: args.endAt,
      deepMin: args.deepMin,
      lightMin: args.lightMin,
      remMin: args.remMin,
      awakeMin: args.awakeMin,
      wakeups: args.wakeups,
      segments: sortedSegments,
      source,
      ...(args.screenshotId !== undefined
        ? { screenshotId: args.screenshotId }
        : {}),
    });
    return await ctx.db.get("sleepNights", id);
  },
});

export const remove = mutation({
  args: { id: v.id("sleepNights") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("sleepNights", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("sleepNights", args.id);
    return existing;
  },
});

export const night = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    const userId = await requireUser(ctx);
    return await getNightByDate(ctx, userId, args.date);
  },
});

export const range = query({
  args: {
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.startDate, "startDate");
    assertValidDate(args.endDate, "endDate");
    if (args.startDate > args.endDate) {
      throw new ConvexError("startDate must not be after endDate");
    }
    if (diffDays(args.startDate, args.endDate) > MAX_RANGE_DAYS) {
      throw new ConvexError("Range is too long");
    }
    const userId = await requireUser(ctx);
    const rows = await ctx.db
      .query("sleepNights")
      .withIndex("by_user_date", (q) =>
        q
          .eq("userId", userId)
          .gte("date", args.startDate)
          .lte("date", args.endDate),
      )
      .collect();
    return rows.sort((a, b) => a.date.localeCompare(b.date));
  },
});

export const shortSleepGuidance = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    const userId = await requireUser(ctx);
    const recent = await ctx.db
      .query("sleepNights")
      .withIndex("by_user_date", (q) =>
        q
          .eq("userId", userId)
          .gte("date", addDays(args.date, -2))
          .lte("date", args.date),
      )
      .collect();

    return sleepTrainingGuidance(
      recent.map((n) => ({
        date: n.date,
        asleepMin: computeAsleepMinutes(n),
      })),
    );
  },
});

export const overview = query({
  args: {
    today: v.string(),
    windowDays: v.optional(v.union(v.literal(14), v.literal(30))),
    selectedDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.today, "today");
    if (args.selectedDate !== undefined) {
      assertValidDate(args.selectedDate, "selectedDate");
    }
    const { userId, profile } = await requireProfile(ctx);
    const windowDays = args.windowDays ?? 14;
    const windowStart = addDays(args.today, -(windowDays - 1));
    const avg14Start = addDays(args.today, -13);

    const recentNights = await ctx.db
      .query("sleepNights")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .order("desc")
      .take(60);

    const windowNights = recentNights
      .filter((n) => n.date >= windowStart && n.date <= args.today)
      .sort((a, b) => a.date.localeCompare(b.date));

    const last14Nights = recentNights.filter(
      (n) => n.date >= avg14Start && n.date <= args.today,
    );
    const avg14Wakeups = averageWakeups(last14Nights);

    const shortSleepWindow = recentNights.filter(
      (n) => n.date >= addDays(args.today, -2) && n.date <= args.today,
    );
    const sleepNote = sleepTrainingGuidance(
      shortSleepWindow.map((n) => ({
        date: n.date,
        asleepMin: computeAsleepMinutes(n),
      })),
    );

    const latestNight =
      recentNights.find((n) => n.date <= args.today) ?? recentNights[0] ?? null;

    let selectedNight: Doc<"sleepNights"> | null = latestNight;
    if (args.selectedDate) {
      const fromRecent = recentNights.find((n) => n.date === args.selectedDate);
      selectedNight =
        fromRecent ?? (await getNightByDate(ctx, userId, args.selectedDate));
    }

    return {
      today: args.today,
      windowDays,
      timeZone: profile.timeZone,
      selectedNight,
      latestNight,
      windowNights,
      recentNights: recentNights.slice(0, 30),
      avg14Wakeups,
      sleepNote,
    };
  },
});
