import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { hrFormulaValidator } from "./lib/validators";

function isLocalDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

const profileFields = {
  birthDate: v.string(),
  hrFormula: hrFormulaValidator,
  weightKg: v.number(),
  bodyFatPct: v.number(),
  planStartDate: v.string(),
  glassMl: v.number(),
  waterGoal: v.number(),
  waterMax: v.number(),
  surplusMin: v.number(),
  surplusMax: v.number(),
  calorieOverride: v.optional(v.number()),
  timeZone: v.string(),
};

function validateProfile(args: {
  birthDate: string;
  weightKg: number;
  bodyFatPct: number;
  planStartDate: string;
  glassMl: number;
  waterGoal: number;
  waterMax: number;
  surplusMin: number;
  surplusMax: number;
  calorieOverride?: number;
  timeZone: string;
}) {
  if (!isLocalDateString(args.birthDate)) {
    throw new ConvexError("Enter a valid birth date (YYYY-MM-DD)");
  }
  if (!isLocalDateString(args.planStartDate)) {
    throw new ConvexError("Enter a valid plan start date (YYYY-MM-DD)");
  }
  if (!Number.isFinite(args.weightKg) || args.weightKg <= 0) {
    throw new ConvexError("Weight must be greater than 0");
  }
  if (!Number.isFinite(args.bodyFatPct) || args.bodyFatPct < 0 || args.bodyFatPct >= 100) {
    throw new ConvexError("Body fat must be between 0 and 100");
  }
  if (!Number.isFinite(args.surplusMin) || !Number.isFinite(args.surplusMax) || args.surplusMin > args.surplusMax) {
    throw new ConvexError("Surplus minimum must not exceed maximum");
  }
  if (args.calorieOverride != null && (!Number.isFinite(args.calorieOverride) || args.calorieOverride <= 0)) {
    throw new ConvexError("Calorie override must be greater than 0");
  }
  if (args.glassMl <= 0 || args.waterGoal <= 0 || args.waterMax < args.waterGoal) {
    throw new ConvexError("Water settings are invalid");
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: args.timeZone }).format(0);
  } catch {
    throw new ConvexError("Enter a valid timezone");
  }
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    return await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
  },
});

export const save = mutation({
  args: profileFields,
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    validateProfile(args);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const doc = {
      userId,
      birthDate: args.birthDate,
      hrFormula: args.hrFormula,
      weightKg: args.weightKg,
      bodyFatPct: args.bodyFatPct,
      planStartDate: args.planStartDate,
      glassMl: args.glassMl,
      waterGoal: args.waterGoal,
      waterMax: args.waterMax,
      surplusMin: args.surplusMin,
      surplusMax: args.surplusMax,
      timeZone: args.timeZone,
    };
    if (existing) {
      await ctx.db.patch("profiles", existing._id, {
        ...doc,
        calorieOverride: args.calorieOverride,
      });
      return existing._id;
    }
    return await ctx.db.insert("profiles", {
      ...doc,
      ...(args.calorieOverride === undefined ? {} : { calorieOverride: args.calorieOverride }),
    });
  },
});
