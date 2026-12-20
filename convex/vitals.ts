import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { sourceValidator } from "./lib/validators";
import { diffDays, isLocalDate } from "../lib/dates";

const MAX_RANGE_DAYS = 366;

function assertValidDate(date: string, label = "date") {
  if (!isLocalDate(date)) {
    throw new ConvexError(`Enter a valid ${label} (YYYY-MM-DD)`);
  }
}

export const day = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    const userId = await requireUser(ctx);
    const [vitalsRows, weightRows] = await Promise.all([
      ctx.db
        .query("dailyVitals")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", userId).eq("date", args.date),
        )
        .take(2),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", userId).eq("date", args.date),
        )
        .take(2),
    ]);
    return {
      date: args.date,
      vitals: vitalsRows[0] ?? null,
      weight: weightRows[0] ?? null,
    };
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

    const [vitals, weights, latestWeightRows] = await Promise.all([
      ctx.db
        .query("dailyVitals")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .order("desc")
        .take(1),
    ]);

    vitals.sort((a, b) => a.date.localeCompare(b.date));
    weights.sort((a, b) => a.date.localeCompare(b.date));

    return {
      vitals,
      weights,
      latestWeight: latestWeightRows[0] ?? null,
    };
  },
});

export const saveDailyVitals = mutation({
  args: {
    date: v.string(),
    steps: v.optional(v.union(v.number(), v.null())),
    avgHr: v.optional(v.union(v.number(), v.null())),
    source: v.optional(sourceValidator),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    const userId = await requireUser(ctx);

    if (
      args.steps !== undefined &&
      args.steps !== null &&
      (!Number.isFinite(args.steps) || args.steps < 0 || args.steps > 200_000)
    ) {
      throw new ConvexError("Steps must be between 0 and 200,000");
    }
    if (
      args.avgHr !== undefined &&
      args.avgHr !== null &&
      (!Number.isFinite(args.avgHr) || args.avgHr < 25 || args.avgHr > 240)
    ) {
      throw new ConvexError("Average heart rate must be between 25 and 240 bpm");
    }

    const existingRows = await ctx.db
      .query("dailyVitals")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", args.date),
      )
      .take(2);
    const existing = existingRows[0] ?? null;

    const nextSteps =
      args.steps === undefined
        ? existing?.steps
        : args.steps === null
          ? undefined
          : Math.round(args.steps);
    const nextAvgHr =
      args.avgHr === undefined
        ? existing?.avgHr
        : args.avgHr === null
          ? undefined
          : Math.round(args.avgHr);

    if (nextSteps === undefined && nextAvgHr === undefined) {
      if (existing) {
        await ctx.db.delete("dailyVitals", existing._id);
      }
      return null;
    }

    const source = args.source ?? existing?.source ?? "manual";

    if (existing) {
      await ctx.db.patch("dailyVitals", existing._id, {
        steps: nextSteps,
        avgHr: nextAvgHr,
        source,
      });
      return await ctx.db.get("dailyVitals", existing._id);
    }

    const id = await ctx.db.insert("dailyVitals", {
      userId,
      date: args.date,
      ...(nextSteps === undefined ? {} : { steps: nextSteps }),
      ...(nextAvgHr === undefined ? {} : { avgHr: nextAvgHr }),
      source,
    });
    return await ctx.db.get("dailyVitals", id);
  },
});

export const logBodyWeight = mutation({
  args: {
    date: v.string(),
    kg: v.number(),
    bodyFatPct: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertValidDate(args.date);
    if (!Number.isFinite(args.kg) || args.kg <= 0 || args.kg > 500) {
      throw new ConvexError("Weight must be greater than 0 kg");
    }
    if (
      args.bodyFatPct !== undefined &&
      (!Number.isFinite(args.bodyFatPct) ||
        args.bodyFatPct < 0 ||
        args.bodyFatPct >= 100)
    ) {
      throw new ConvexError("Body fat must be between 0 and 100%");
    }

    const userId = await requireUser(ctx);
    const existingRows = await ctx.db
      .query("bodyWeights")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", args.date),
      )
      .take(2);
    const existing = existingRows[0] ?? null;

    if (existing) {
      await ctx.db.patch("bodyWeights", existing._id, {
        kg: Math.round(args.kg * 10) / 10,
        bodyFatPct: args.bodyFatPct,
      });
      return await ctx.db.get("bodyWeights", existing._id);
    }

    const id = await ctx.db.insert("bodyWeights", {
      userId,
      date: args.date,
      kg: Math.round(args.kg * 10) / 10,
      ...(args.bodyFatPct === undefined ? {} : { bodyFatPct: args.bodyFatPct }),
    });
    return await ctx.db.get("bodyWeights", id);
  },
});

export const removeBodyWeight = mutation({
  args: { id: v.id("bodyWeights") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("bodyWeights", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("bodyWeights", args.id);
    return existing;
  },
});
