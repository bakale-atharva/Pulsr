import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  hrFormulaValidator,
  mealValidator,
  nutrientsValidator,
  sleepStageValidator,
  sourceValidator,
} from "./lib/validators";

const userId = v.string();

export default defineSchema({
  profiles: defineTable({
    userId,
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
  }).index("by_user", ["userId"]),

  bodyWeights: defineTable({
    userId,
    date: v.string(),
    kg: v.number(),
    bodyFatPct: v.optional(v.number()),
  }).index("by_user_date", ["userId", "date"]),

  waterEntries: defineTable({
    userId,
    date: v.string(),
    at: v.number(),
    ml: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  dailyVitals: defineTable({
    userId,
    date: v.string(),
    steps: v.optional(v.number()),
    avgHr: v.optional(v.number()),
    source: sourceValidator,
    screenshotId: v.optional(v.id("_storage")),
  }).index("by_user_date", ["userId", "date"]),

  sleepNights: defineTable({
    userId,
    date: v.string(),
    startAt: v.number(),
    endAt: v.number(),
    deepMin: v.number(),
    lightMin: v.number(),
    remMin: v.number(),
    awakeMin: v.number(),
    wakeups: v.number(),
    segments: v.array(
      v.object({
        stage: sleepStageValidator,
        startAt: v.number(),
        endAt: v.number(),
      }),
    ),
    source: sourceValidator,
    screenshotId: v.optional(v.id("_storage")),
  }).index("by_user_date", ["userId", "date"]),

  foods: defineTable({
    userId,
    name: v.string(),
    source: v.union(v.literal("usda"), v.literal("ai"), v.literal("manual")),
    fdcId: v.optional(v.number()),
    per100g: nutrientsValidator,
  }).index("by_user", ["userId"]),

  recipes: defineTable({
    userId,
    name: v.string(),
    servings: v.number(),
    ingredients: v.array(
      v.object({
        foodId: v.id("foods"),
        label: v.string(),
        grams: v.number(),
      }),
    ),
    notes: v.optional(v.string()),
    archived: v.boolean(),
  }).index("by_user", ["userId"]),

  mealEntries: defineTable({
    userId,
    date: v.string(),
    at: v.number(),
    meal: mealValidator,
    name: v.string(),
    recipeId: v.optional(v.id("recipes")),
    foodId: v.optional(v.id("foods")),
    servings: v.optional(v.number()),
    grams: v.optional(v.number()),
    nutrients: nutrientsValidator,
    hasEstimate: v.boolean(),
  }).index("by_user_date", ["userId", "date"]),

  workoutSessions: defineTable({
    userId,
    date: v.string(),
    planDay: v.number(),
    kind: v.string(),
    status: v.union(v.literal("active"), v.literal("done"), v.literal("skipped")),
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    mobility: v.array(v.string()),
    notes: v.optional(v.string()),
  }).index("by_user_date", ["userId", "date"]),

  setLogs: defineTable({
    userId,
    sessionId: v.id("workoutSessions"),
    date: v.string(),
    at: v.number(),
    exerciseId: v.string(),
    variation: v.string(),
    weightKg: v.optional(v.number()),
    setNo: v.number(),
    reps: v.number(),
    warmup: v.boolean(),
    toFailure: v.boolean(),
    painful: v.boolean(),
  }).index("by_user_date", ["userId", "date"]),

  cardioLogs: defineTable({
    userId,
    sessionId: v.id("workoutSessions"),
    date: v.string(),
    at: v.number(),
    activity: v.string(),
    minutes: v.number(),
    avgHr: v.optional(v.number()),
    peakHr: v.optional(v.number()),
    rounds: v.optional(v.number()),
    mileSeconds: v.optional(v.number()),
  }).index("by_user_date", ["userId", "date"]),

  planPauses: defineTable({
    userId,
    startDate: v.string(),
    endDate: v.string(),
    reason: v.union(v.literal("deload"), v.literal("sick"), v.literal("travel")),
  }).index("by_user", ["userId"]),
});
