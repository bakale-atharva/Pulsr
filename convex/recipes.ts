import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import {
  isCompleteNutrients,
  perServingNutrients,
  sumIngredientNutrients,
  unknownNutrients,
  type Nutrients,
} from "../lib/nutrients";

const ingredientInputValidator = v.object({
  foodId: v.id("foods"),
  label: v.string(),
  grams: v.number(),
});

export type EnrichedRecipeIngredient = {
  foodId: Id<"foods">;
  label: string;
  grams: number;
  food: Doc<"foods"> | null;
};

export type EnrichedRecipe = Doc<"recipes"> & {
  resolvedIngredients: EnrichedRecipeIngredient[];
  totalNutrients: Nutrients;
  perServingNutrients: Nutrients;
  hasEstimate: boolean;
  isComplete: boolean;
};

async function enrichRecipe(
  ctx: QueryCtx | MutationCtx,
  recipe: Doc<"recipes">,
): Promise<EnrichedRecipe> {
  const foods = await Promise.all(
    recipe.ingredients.map((ing) => ctx.db.get("foods", ing.foodId)),
  );

  let hasEstimate = false;
  let allFoodsPresent = true;
  const resolvedIngredients: EnrichedRecipeIngredient[] = recipe.ingredients.map(
    (ing, index) => {
      const food = foods[index];
      const ownedFood = food && food.userId === recipe.userId ? food : null;
      if (!ownedFood) {
        allFoodsPresent = false;
      } else if (ownedFood.source === "ai") {
        hasEstimate = true;
      }
      return {
        foodId: ing.foodId,
        label: ing.label,
        grams: ing.grams,
        food: ownedFood,
      };
    },
  );

  const totalNutrients =
    allFoodsPresent && resolvedIngredients.length > 0
      ? sumIngredientNutrients(
          resolvedIngredients.map((item) => ({
            grams: item.grams,
            per100g: item.food!.per100g,
          })),
        )
      : unknownNutrients();

  const perServing = perServingNutrients(totalNutrients, recipe.servings);

  return {
    ...recipe,
    resolvedIngredients,
    totalNutrients,
    perServingNutrients: perServing,
    hasEstimate,
    isComplete: isCompleteNutrients(totalNutrients),
  };
}

async function validateRecipeArgs(
  ctx: MutationCtx,
  userId: string,
  args: {
    name: string;
    servings: number;
    ingredients: Array<{ foodId: Id<"foods">; label: string; grams: number }>;
    notes?: string;
  },
) {
  const name = args.name.trim();
  if (!name) {
    throw new ConvexError("Recipe name is required");
  }
  if (!Number.isFinite(args.servings) || args.servings <= 0) {
    throw new ConvexError("Servings must be greater than 0");
  }

  const normalizedIngredients: Array<{
    foodId: Id<"foods">;
    label: string;
    grams: number;
  }> = [];

  for (const item of args.ingredients) {
    if (!Number.isFinite(item.grams) || item.grams <= 0) {
      throw new ConvexError("Ingredient grams must be greater than 0");
    }
    const food = await ctx.db.get("foods", item.foodId);
    if (!food || food.userId !== userId) {
      throw new ConvexError("Ingredient food not found");
    }
    const label = item.label.trim() || food.name;
    normalizedIngredients.push({
      foodId: item.foodId,
      label,
      grams: item.grams,
    });
  }

  const notes = args.notes?.trim();
  return {
    name,
    servings: args.servings,
    ingredients: normalizedIngredients,
    notes: notes ? notes : undefined,
  };
}

export const list = query({
  args: {
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<EnrichedRecipe[]> => {
    const userId = await requireUser(ctx);
    const recipes = await ctx.db
      .query("recipes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const visible = args.includeArchived
      ? recipes
      : recipes.filter((recipe) => !recipe.archived);
    visible.sort((a, b) => b._creationTime - a._creationTime);
    return await Promise.all(visible.map((recipe) => enrichRecipe(ctx, recipe)));
  },
});

export const get = query({
  args: { id: v.id("recipes") },
  handler: async (ctx, args): Promise<EnrichedRecipe> => {
    const userId = await requireUser(ctx);
    const recipe = await ctx.db.get("recipes", args.id);
    if (!recipe || recipe.userId !== userId) {
      throw new ConvexError("Not found");
    }
    return await enrichRecipe(ctx, recipe);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    servings: v.number(),
    ingredients: v.array(ingredientInputValidator),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<EnrichedRecipe> => {
    const userId = await requireUser(ctx);
    const validated = await validateRecipeArgs(ctx, userId, args);
    const id = await ctx.db.insert("recipes", {
      userId,
      name: validated.name,
      servings: validated.servings,
      ingredients: validated.ingredients,
      ...(validated.notes === undefined ? {} : { notes: validated.notes }),
      archived: false,
    });
    const inserted = await ctx.db.get("recipes", id);
    if (!inserted) throw new ConvexError("Not found");
    return await enrichRecipe(ctx, inserted);
  },
});

export const update = mutation({
  args: {
    id: v.id("recipes"),
    name: v.string(),
    servings: v.number(),
    ingredients: v.array(ingredientInputValidator),
    notes: v.optional(v.string()),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<EnrichedRecipe> => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("recipes", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    const validated = await validateRecipeArgs(ctx, userId, args);
    await ctx.db.patch("recipes", args.id, {
      name: validated.name,
      servings: validated.servings,
      ingredients: validated.ingredients,
      notes: validated.notes,
      ...(args.archived === undefined ? {} : { archived: args.archived }),
    });
    const updated = await ctx.db.get("recipes", args.id);
    if (!updated) throw new ConvexError("Not found");
    return await enrichRecipe(ctx, updated);
  },
});

export const setArchived = mutation({
  args: {
    id: v.id("recipes"),
    archived: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("recipes", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.patch("recipes", args.id, { archived: args.archived });
    return await ctx.db.get("recipes", args.id);
  },
});

export const remove = mutation({
  args: { id: v.id("recipes") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.get("recipes", args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("recipes", args.id);
    return existing;
  },
});
