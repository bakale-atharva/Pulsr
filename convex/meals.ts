import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { mealValidator, nutrientsValidator } from "./lib/validators";
import { validateNutrientsInput } from "./nutrition";
import { diffDays, eachDate, isLocalDate } from "../lib/dates";
import { localDateFromTimestamp } from "../lib/water";
import {
  isCompleteNutrients,
  perServingNutrients,
  scaleNutrients,
  sumIngredientNutrients,
  sumMealNutrients,
} from "../lib/nutrients";
import { dayTargetForDate, summarizeMealsByType } from "../lib/calorie-day";

const MAX_RANGE_DAYS = 366;

type DbCtx = QueryCtx | MutationCtx;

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

function resolveEntryDate(
  dateArg: string | undefined,
  at: number,
  timeZone: string,
): string {
  if (!Number.isFinite(at) || at <= 0) {
    throw new ConvexError("at must be a positive number");
  }
  if (dateArg === undefined) {
    return localDateFromTimestamp(at, timeZone);
  }
  if (!isLocalDate(dateArg)) {
    throw new ConvexError("Enter a valid date (YYYY-MM-DD)");
  }
  return dateArg;
}

export const day = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    if (!isLocalDate(args.date)) {
      throw new ConvexError("Enter a valid date (YYYY-MM-DD)");
    }
    const { userId, profile } = await requireProfile(ctx);
    const [entries, pauses] = await Promise.all([
      ctx.db
        .query("mealEntries")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", userId).eq("date", args.date),
        )
        .collect(),
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    ]);

    entries.sort((a, b) => a.at - b.at);
    const target = dayTargetForDate(profile, args.date, pauses);
    const summary = summarizeMealsByType(entries);

    return {
      date: args.date,
      entries,
      target,
      summary,
    };
  },
});

export const range = query({
  args: {
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    if (!isLocalDate(args.startDate) || !isLocalDate(args.endDate)) {
      throw new ConvexError("Enter valid dates (YYYY-MM-DD)");
    }
    if (args.startDate > args.endDate) {
      throw new ConvexError("startDate must not be after endDate");
    }
    if (diffDays(args.startDate, args.endDate) > MAX_RANGE_DAYS) {
      throw new ConvexError("Range is too long");
    }
    const { userId, profile } = await requireProfile(ctx);
    const [entries, pauses] = await Promise.all([
      ctx.db
        .query("mealEntries")
        .withIndex("by_user_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", args.startDate)
            .lte("date", args.endDate),
        )
        .collect(),
      ctx.db
        .query("planPauses")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    ]);

    const entriesByDate = new Map<string, Doc<"mealEntries">[]>();
    for (const entry of entries) {
      const list = entriesByDate.get(entry.date);
      if (list) {
        list.push(entry);
      } else {
        entriesByDate.set(entry.date, [entry]);
      }
    }

    return eachDate(args.startDate, args.endDate).map((date) => {
      const dayEntries = entriesByDate.get(date) ?? [];
      const target = dayTargetForDate(profile, date, pauses);
      const totals = sumMealNutrients(dayEntries.map((item) => item.nutrients));
      const hasEstimate = dayEntries.some((item) => item.hasEstimate);
      return {
        date,
        kcal: totals.kcal,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
        minKcal: target.minKcal,
        maxKcal: target.maxKcal,
        isRest: target.isRest,
        count: dayEntries.length,
        hasIncomplete:
          dayEntries.length > 0 && !isCompleteNutrients(totals),
        hasEstimate,
      };
    });
  },
});

export const logRecipe = mutation({
  args: {
    date: v.optional(v.string()),
    at: v.number(),
    meal: mealValidator,
    recipeId: v.id("recipes"),
    servings: v.number(),
  },
  handler: async (ctx, args) => {
    if (!Number.isFinite(args.servings) || args.servings <= 0) {
      throw new ConvexError("Servings must be greater than 0");
    }
    const { userId, profile } = await requireProfile(ctx);
    const date = resolveEntryDate(args.date, args.at, profile.timeZone);

    const recipe = await ctx.db.get("recipes", args.recipeId);
    if (!recipe || recipe.userId !== userId) {
      throw new ConvexError("Recipe not found");
    }
    if (recipe.ingredients.length === 0) {
      throw new ConvexError("Add at least one ingredient to this recipe first");
    }

    const foods = await Promise.all(
      recipe.ingredients.map((ing) => ctx.db.get("foods", ing.foodId)),
    );
    let hasEstimate = false;
    const ingredientNutrients = recipe.ingredients.map((ing, index) => {
      const food = foods[index];
      if (!food || food.userId !== userId) {
        throw new ConvexError("Recipe ingredient food not found");
      }
      if (food.source === "ai") {
        hasEstimate = true;
      }
      return {
        grams: ing.grams,
        per100g: food.per100g,
      };
    });

    const total = sumIngredientNutrients(ingredientNutrients);
    const perServing = perServingNutrients(total, recipe.servings);
    const snapshot = scaleNutrients(perServing, args.servings);

    const id = await ctx.db.insert("mealEntries", {
      userId,
      date,
      at: args.at,
      meal: args.meal,
      name: recipe.name,
      recipeId: recipe._id,
      servings: args.servings,
      nutrients: snapshot,
      hasEstimate,
    });
    return await ctx.db.get("mealEntries", id);
  },
});

export const logFood = mutation({
  args: {
    date: v.optional(v.string()),
    at: v.number(),
    meal: mealValidator,
    foodId: v.id("foods"),
    grams: v.number(),
  },
  handler: async (ctx, args) => {
    if (!Number.isFinite(args.grams) || args.grams <= 0) {
      throw new ConvexError("Grams must be greater than 0");
    }
    const { userId, profile } = await requireProfile(ctx);
    const date = resolveEntryDate(args.date, args.at, profile.timeZone);

    const food = await ctx.db.get("foods", args.foodId);
    if (!food || food.userId !== userId) {
      throw new ConvexError("Food not found");
    }

    const snapshot = scaleNutrients(food.per100g, args.grams / 100);
    const id = await ctx.db.insert("mealEntries", {
      userId,
      date,
      at: args.at,
      meal: args.meal,
      name: food.name,
      foodId: food._id,
      grams: args.grams,
      nutrients: snapshot,
      hasEstimate: food.source === "ai",
    });
    return await ctx.db.get("mealEntries", id);
  },
});

export const logManual = mutation({
  args: {
    date: v.optional(v.string()),
    at: v.number(),
    meal: mealValidator,
    name: v.string(),
    nutrients: nutrientsValidator,
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    if (!name) {
      throw new ConvexError("Meal name is required");
    }
    const { userId, profile } = await requireProfile(ctx);
    const date = resolveEntryDate(args.date, args.at, profile.timeZone);
    const nutrients = validateNutrientsInput(args.nutrients);

    const id = await ctx.db.insert("mealEntries", {
      userId,
      date,
      at: args.at,
      meal: args.meal,
      name,
      nutrients,
      hasEstimate: false,
    });
    return await ctx.db.get("mealEntries", id);
  },
});

export const remove = mutation({
  args: { id: v.id("mealEntries") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("mealEntries", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("mealEntries", args.id);
    return existing;
  },
});
