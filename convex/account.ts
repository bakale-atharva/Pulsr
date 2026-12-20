import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { matchesDeleteConfirmation } from "../lib/export-data";

export const exportAll = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);

    const [
      profile,
      bodyWeights,
      waterEntries,
      dailyVitals,
      sleepNights,
      foods,
      recipes,
      mealEntries,
      workoutSessions,
      setLogs,
      cardioLogs,
      planPauses,
    ] = await Promise.all([
      ctx.db
        .query("profiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique(),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("waterEntries")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("dailyVitals")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("sleepNights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("foods")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("recipes")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("mealEntries")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("workoutSessions")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("setLogs")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("cardioLogs")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    ]);

    return {
      version: 1 as const,
      profile,
      bodyWeights,
      waterEntries,
      dailyVitals,
      sleepNights,
      foods,
      recipes,
      mealEntries,
      workoutSessions,
      setLogs,
      cardioLogs,
      planPauses,
    };
  },
});

export const deleteAll = mutation({
  args: {
    confirmation: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);

    if (!matchesDeleteConfirmation(args.confirmation)) {
      throw new ConvexError('Type "DELETE ALL" to confirm deletion');
    }

    const [
      profiles,
      bodyWeights,
      waterEntries,
      dailyVitals,
      sleepNights,
      foods,
      recipes,
      mealEntries,
      workoutSessions,
      setLogs,
      cardioLogs,
      planPauses,
    ] = await Promise.all([
      ctx.db
        .query("profiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("waterEntries")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("dailyVitals")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("sleepNights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("foods")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("recipes")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("mealEntries")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("workoutSessions")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("setLogs")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("cardioLogs")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    ]);

    for (const vital of dailyVitals) {
      if (vital.screenshotId) {
        try {
          await ctx.storage.delete(vital.screenshotId);
        } catch {
          // Ignore missing storage blob
        }
      }
    }
    for (const night of sleepNights) {
      if (night.screenshotId) {
        try {
          await ctx.storage.delete(night.screenshotId);
        } catch {
          // Ignore missing storage blob
        }
      }
    }

    await Promise.all([
      ...profiles.map((doc) => ctx.db.delete("profiles", doc._id)),
      ...bodyWeights.map((doc) => ctx.db.delete("bodyWeights", doc._id)),
      ...waterEntries.map((doc) => ctx.db.delete("waterEntries", doc._id)),
      ...dailyVitals.map((doc) => ctx.db.delete("dailyVitals", doc._id)),
      ...sleepNights.map((doc) => ctx.db.delete("sleepNights", doc._id)),
      ...foods.map((doc) => ctx.db.delete("foods", doc._id)),
      ...recipes.map((doc) => ctx.db.delete("recipes", doc._id)),
      ...mealEntries.map((doc) => ctx.db.delete("mealEntries", doc._id)),
      ...workoutSessions.map((doc) => ctx.db.delete("workoutSessions", doc._id)),
      ...setLogs.map((doc) => ctx.db.delete("setLogs", doc._id)),
      ...cardioLogs.map((doc) => ctx.db.delete("cardioLogs", doc._id)),
      ...planPauses.map((doc) => ctx.db.delete("planPauses", doc._id)),
    ]);

    const deleted =
      profiles.length +
      bodyWeights.length +
      waterEntries.length +
      dailyVitals.length +
      sleepNights.length +
      foods.length +
      recipes.length +
      mealEntries.length +
      workoutSessions.length +
      setLogs.length +
      cardioLogs.length +
      planPauses.length;

    return { deleted };
  },
});
