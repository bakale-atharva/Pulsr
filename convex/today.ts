import { ConvexError, v } from "convex/values";
import { query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { addDays, isLocalDate } from "../lib/dates";
import { dayTargetForDate, summarizeMealsByType } from "../lib/calorie-day";
import { ageOn, heartRateZones } from "../lib/health/heart-rate";
import {
  computeAsleepMinutes,
  sleepTrainingGuidance,
} from "../lib/health/sleep-reference";
import { buildSignalBand } from "../lib/signal-band";
import { getPlanDay } from "../lib/training/plan";
import {
  planPositionForDate,
  resolveDisplayStatus,
  weekOffGuidance,
} from "../lib/training/schedule";

async function requireProfile(ctx: QueryCtx): Promise<{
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

function safeAgeOn(birthDate: string, date: string): number {
  if (date < birthDate) return 0;
  return ageOn(birthDate, date);
}

export const overview = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    if (!isLocalDate(args.today)) {
      throw new ConvexError("Enter a valid date (YYYY-MM-DD)");
    }

    const { userId, profile } = await requireProfile(ctx);
    const bandQueryStart = addDays(args.today, -7);
    const bandQueryEnd = addDays(args.today, 1);

    const [
      waterEntries,
      mealEntries,
      setLogs,
      cardioLogs,
      pauses,
      recentSleep,
      todayVitalsRows,
      todayWeightRows,
      latestWeightRows,
      todaySessionRows,
      recipes,
    ] = await Promise.all([
      ctx.db
        .query("waterEntries")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", bandQueryStart)
            .lte("date", bandQueryEnd),
        )
        .collect(),
      ctx.db
        .query("mealEntries")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", bandQueryStart)
            .lte("date", bandQueryEnd),
        )
        .collect(),
      ctx.db
        .query("setLogs")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", bandQueryStart)
            .lte("date", bandQueryEnd),
        )
        .collect(),
      ctx.db
        .query("cardioLogs")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", bandQueryStart)
            .lte("date", bandQueryEnd),
        )
        .collect(),
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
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
          q.eq("userId", userId).eq("date", args.today),
        )
        .take(2),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", userId).eq("date", args.today),
        )
        .take(2),
      ctx.db
        .query("bodyWeights")
        .withIndex("by_user_date", (q) => q.eq("userId", userId))
        .order("desc")
        .take(1),
      ctx.db
        .query("workoutSessions")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", userId).eq("date", args.today),
        )
        .take(2),
      ctx.db
        .query("recipes")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .take(50),
    ]);

    const signalBand = buildSignalBand({
      today: args.today,
      timeZone: profile.timeZone,
      waterEntries,
      mealEntries,
      setLogs,
      cardioLogs,
    });

    const todayWaterEntries = waterEntries
      .filter((entry) => entry.date === args.today)
      .sort((a, b) => a.at - b.at);

    const todayMealEntries = mealEntries
      .filter((entry) => entry.date === args.today)
      .sort((a, b) => a.at - b.at);

    const mealTarget = dayTargetForDate(profile, args.today, pauses);
    const mealSummary = summarizeMealsByType(todayMealEntries);

    const todaySleep =
      recentSleep.find((night) => night.date === args.today) ?? null;

    const sleepNote = sleepTrainingGuidance(
      recentSleep.map((night) => ({
        date: night.date,
        asleepMin: computeAsleepMinutes(night),
      })),
    );

    const position = planPositionForDate(
      profile.planStartDate,
      args.today,
      pauses,
    );
    const activePause =
      pauses.find(
        (pause) =>
          args.today >= pause.startDate && args.today <= pause.endDate,
      ) ?? null;
    const daySpec =
      position.status === "active" ? getPlanDay(position.planDay) : null;
    const todaySessionDoc = todaySessionRows[0] ?? null;
    const displayStatus = resolveDisplayStatus({
      date: args.today,
      today: args.today,
      position,
      session: todaySessionDoc
        ? { date: todaySessionDoc.date, status: todaySessionDoc.status }
        : undefined,
    });

    const todayWorkSets = setLogs.filter(
      (log) => log.date === args.today && !log.warmup,
    ).length;
    const todayCardioMinutes = cardioLogs
      .filter((log) => log.date === args.today)
      .reduce((sum, log) => sum + log.minutes, 0);

    const age = safeAgeOn(profile.birthDate, args.today);
    const zones = heartRateZones(age, profile.hrFormula);
    const breakGuidance = weekOffGuidance(
      profile.planStartDate,
      args.today,
      pauses,
    );

    const activeRecipes = recipes
      .filter((recipe) => !recipe.archived)
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      today: args.today,
      age,
      signalBand,
      water: {
        entries: todayWaterEntries,
        totalMl: todayWaterEntries.reduce((sum, entry) => sum + entry.ml, 0),
      },
      calories: {
        entries: todayMealEntries,
        target: mealTarget,
        summary: mealSummary,
      },
      sleep: {
        todayNight: todaySleep,
        asleepMin: todaySleep ? computeAsleepMinutes(todaySleep) : null,
        sleepNote,
      },
      vitals: {
        todayVitals: todayVitalsRows[0] ?? null,
        todayWeight: todayWeightRows[0] ?? null,
        latestWeight: latestWeightRows[0] ?? null,
      },
      training: {
        position,
        activePause,
        daySpec,
        session: todaySessionDoc,
        displayStatus,
        workSetsLogged: todayWorkSets,
        cardioMinutesLogged: todayCardioMinutes,
        zones,
        breakGuidance,
      },
      recipes: activeRecipes.map((recipe) => ({
        _id: recipe._id,
        name: recipe.name,
        servings: recipe.servings,
      })),
    };
  },
});
