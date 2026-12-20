import { ConvexError, v } from "convex/values";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import { nutrientsValidator } from "./lib/validators";
import {
  NUTRIENT_KEYS,
  parseUsdaFoodNutrients,
  type Nutrients,
  type UsdaFoodNutrient,
} from "../lib/nutrients";
import {
  ESTIMATE_NUTRIENTS_JSON_SCHEMA,
  OpenRouterGuardError,
  PARSE_RECIPE_JSON_SCHEMA,
  parseFreeModelList,
  requestOpenRouterJson,
  validateEstimatedNutrients,
  validateParsedIngredients,
  type ParsedRecipeIngredient,
} from "../lib/openrouter";

const USDA_BASE_URL = "https://api.nal.usda.gov/fdc/v1";

const foodSourceValidator = v.union(
  v.literal("usda"),
  v.literal("ai"),
  v.literal("manual"),
);

export type UsdaSearchCandidate = {
  fdcId: number;
  name: string;
  dataType: string | null;
  brandOwner: string | null;
  per100g: Nutrients;
  cachedFoodId: string | null;
};

export type SearchUsdaResult =
  | { ok: true; items: UsdaSearchCandidate[] }
  | { ok: false; reason: "missing_api_key" | "unavailable"; message: string; items: [] };

export type ImportUsdaResult =
  | { ok: true; food: Doc<"foods"> }
  | { ok: false; reason: "missing_api_key" | "not_found" | "unavailable"; message: string };

export type ParseRecipeResult =
  | { ok: true; model: string; ingredients: ParsedRecipeIngredient[] }
  | {
      ok: false;
      reason:
        | "paid_model_refused"
        | "missing_api_key"
        | "rate_limit"
        | "unavailable"
        | "invalid_response";
      message: string;
    };

export type EstimateFoodResult =
  | { ok: true; model: string; food: Doc<"foods"> }
  | {
      ok: false;
      reason:
        | "paid_model_refused"
        | "missing_api_key"
        | "rate_limit"
        | "unavailable"
        | "invalid_response";
      message: string;
    };

// Best-effort in-isolate rate guard matching OpenRouter's free-tier limits (20/min, 50/day).
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const MAX_PER_MINUTE = 20;
const MAX_PER_DAY = 50;
const aiRequestTimestamps = new Map<string, number[]>();

function checkAndRecordAiQuota(userId: string, now: number): boolean {
  const history = (aiRequestTimestamps.get(userId) ?? []).filter(
    (ts) => now - ts < DAY_MS,
  );
  const lastMinuteCount = history.filter((ts) => now - ts < MINUTE_MS).length;
  if (lastMinuteCount >= MAX_PER_MINUTE || history.length >= MAX_PER_DAY) {
    aiRequestTimestamps.set(userId, history);
    return false;
  }
  history.push(now);
  aiRequestTimestamps.set(userId, history);
  return true;
}

export function validateNutrientsInput(nutrients: Nutrients): Nutrients {
  const cleaned = { ...nutrients };
  for (const key of NUTRIENT_KEYS) {
    const val = cleaned[key];
    if (val === null) continue;
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
      throw new ConvexError(`Invalid value for ${key}`);
    }
  }
  return cleaned;
}

export const listFoods = query({
  args: {
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const foods = await ctx.db
      .query("foods")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const term = args.search?.trim().toLowerCase();
    const filtered = term
      ? foods.filter((food) => food.name.toLowerCase().includes(term))
      : foods;
    return filtered.sort((a, b) => b._creationTime - a._creationTime);
  },
});

export const saveManualFood = mutation({
  args: {
    name: v.string(),
    per100g: nutrientsValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const name = args.name.trim();
    if (!name) {
      throw new ConvexError("Food name is required");
    }
    const per100g = validateNutrientsInput(args.per100g);
    const id = await ctx.db.insert("foods", {
      userId,
      name,
      source: "manual",
      per100g,
    });
    return await ctx.db.get("foods", id);
  },
});

export const removeFood = mutation({
  args: { id: v.id("foods") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const food = await ctx.db.get("foods", args.id);
    if (!food || food.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("foods", args.id);
    return food;
  },
});

export const getUserFoodsInternal = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("foods")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

export const getCachedUsdaFoodInternal = internalQuery({
  args: { userId: v.string(), fdcId: v.number() },
  handler: async (ctx, args) => {
    const foods = await ctx.db
      .query("foods")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    return foods.find((f) => f.source === "usda" && f.fdcId === args.fdcId) ?? null;
  },
});

export const upsertFoodInternal = internalMutation({
  args: {
    userId: v.string(),
    name: v.string(),
    source: foodSourceValidator,
    fdcId: v.optional(v.number()),
    per100g: nutrientsValidator,
  },
  handler: async (ctx, args): Promise<Doc<"foods">> => {
    if (args.source === "usda" && args.fdcId !== undefined) {
      const existing = await ctx.db
        .query("foods")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect();
      const match = existing.find(
        (f) => f.source === "usda" && f.fdcId === args.fdcId,
      );
      if (match) {
        await ctx.db.patch("foods", match._id, {
          name: args.name,
          per100g: args.per100g,
        });
        const updated = await ctx.db.get("foods", match._id);
        if (!updated) throw new ConvexError("Not found");
        return updated;
      }
    }

    const id = await ctx.db.insert("foods", {
      userId: args.userId,
      name: args.name,
      source: args.source,
      ...(args.fdcId === undefined ? {} : { fdcId: args.fdcId }),
      per100g: args.per100g,
    });
    const inserted = await ctx.db.get("foods", id);
    if (!inserted) throw new ConvexError("Failed to save food");
    return inserted;
  },
});

type UsdaSearchResponse = {
  foods?: Array<{
    fdcId?: number;
    description?: string;
    dataType?: string;
    brandOwner?: string;
    foodNutrients?: UsdaFoodNutrient[];
  }>;
};

type UsdaDetailResponse = {
  fdcId?: number;
  description?: string;
  foodNutrients?: UsdaFoodNutrient[];
};

const DATA_TYPE_RANK: Record<string, number> = {
  Foundation: 0,
  "SR Legacy": 1,
  "Survey (FNDDS)": 2,
  Branded: 3,
};

export const searchUsda = action({
  args: { query: v.string() },
  handler: async (ctx, args): Promise<SearchUsdaResult> => {
    const userId = await requireUser(ctx);
    const queryText = args.query.trim();
    if (!queryText) {
      return { ok: true, items: [] };
    }

    const apiKey = process.env.USDA_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        reason: "missing_api_key",
        message:
          "USDA search needs USDA_API_KEY in Convex settings. Use saved foods or manual entry.",
        items: [],
      };
    }

    const url = new URL(`${USDA_BASE_URL}/foods/search`);
    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("query", queryText);
    url.searchParams.set("pageSize", "12");

    try {
      const response = await fetch(url.toString());
      if (!response.ok) {
        return {
          ok: false,
          reason: "unavailable",
          message: `USDA search returned status ${response.status}. Use manual entry.`,
          items: [],
        };
      }
      const data = (await response.json()) as UsdaSearchResponse;
      const existing: Doc<"foods">[] = await ctx.runQuery(
        internal.nutrition.getUserFoodsInternal,
        { userId },
      );
      const cachedByFdcId = new Map<number, Doc<"foods">>();
      for (const food of existing) {
        if (food.source === "usda" && food.fdcId !== undefined) {
          cachedByFdcId.set(food.fdcId, food);
        }
      }

      const rawFoods = Array.isArray(data.foods) ? data.foods : [];
      const items: UsdaSearchCandidate[] = rawFoods
        .filter(
          (item): item is Required<Pick<typeof item, "fdcId" | "description">> & typeof item =>
            typeof item.fdcId === "number" &&
            typeof item.description === "string" &&
            item.description.trim().length > 0,
        )
        .map((item) => {
          const cached = cachedByFdcId.get(item.fdcId);
          return {
            fdcId: item.fdcId,
            name: item.description.trim(),
            dataType: item.dataType ?? null,
            brandOwner: item.brandOwner ?? null,
            per100g: cached
              ? cached.per100g
              : parseUsdaFoodNutrients(item.foodNutrients ?? []),
            cachedFoodId: cached ? cached._id : null,
          };
        })
        .sort((a, b) => {
          const rankA = a.dataType ? (DATA_TYPE_RANK[a.dataType] ?? 9) : 9;
          const rankB = b.dataType ? (DATA_TYPE_RANK[b.dataType] ?? 9) : 9;
          return rankA - rankB;
        });

      return { ok: true, items };
    } catch {
      return {
        ok: false,
        reason: "unavailable",
        message: "Could not reach USDA right now. Use saved foods or manual entry.",
        items: [],
      };
    }
  },
});

export const importUsdaFood = action({
  args: { fdcId: v.number() },
  handler: async (ctx, args): Promise<ImportUsdaResult> => {
    const userId = await requireUser(ctx);
    if (!Number.isInteger(args.fdcId) || args.fdcId <= 0) {
      throw new ConvexError("Invalid fdcId");
    }

    const cached: Doc<"foods"> | null = await ctx.runQuery(
      internal.nutrition.getCachedUsdaFoodInternal,
      { userId, fdcId: args.fdcId },
    );
    if (cached) {
      return { ok: true, food: cached };
    }

    const apiKey = process.env.USDA_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        reason: "missing_api_key",
        message:
          "USDA detail lookup needs USDA_API_KEY in Convex settings. Enter nutrients manually.",
      };
    }

    const url = new URL(`${USDA_BASE_URL}/food/${args.fdcId}`);
    url.searchParams.set("api_key", apiKey);

    try {
      const response = await fetch(url.toString());
      if (response.status === 404) {
        return {
          ok: false,
          reason: "not_found",
          message: `USDA food #${args.fdcId} was not found.`,
        };
      }
      if (!response.ok) {
        return {
          ok: false,
          reason: "unavailable",
          message: `USDA returned status ${response.status}. Enter nutrients manually.`,
        };
      }

      const detail = (await response.json()) as UsdaDetailResponse;
      const name = detail.description?.trim() || `USDA #${args.fdcId}`;
      const per100g = parseUsdaFoodNutrients(detail.foodNutrients ?? []);

      const saved: Doc<"foods"> = await ctx.runMutation(
        internal.nutrition.upsertFoodInternal,
        {
          userId,
          name,
          source: "usda",
          fdcId: args.fdcId,
          per100g,
        },
      );
      return { ok: true, food: saved };
    } catch {
      return {
        ok: false,
        reason: "unavailable",
        message: "Could not load food details from USDA. Enter nutrients manually.",
      };
    }
  },
});

export const parseRecipeText = action({
  args: { text: v.string() },
  handler: async (ctx, args): Promise<ParseRecipeResult> => {
    const userId = await requireUser(ctx);
    const recipeText = args.text.trim();
    if (!recipeText) {
      throw new ConvexError("Paste recipe ingredients first");
    }

    let models: string[];
    try {
      models = parseFreeModelList(process.env.OPENROUTER_MODELS);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Only :free OpenRouter models are allowed.";
      return { ok: false, reason: "paid_model_refused", message: msg };
    }

    if (!checkAndRecordAiQuota(userId, Date.now())) {
      return {
        ok: false,
        reason: "rate_limit",
        message:
          "Free AI limit reached (20 requests/min or 50/day). Enter ingredients manually.",
      };
    }

    try {
      const reply = await requestOpenRouterJson({
        apiKey: process.env.OPENROUTER_API_KEY,
        models,
        schemaName: "recipe_ingredients",
        schema: PARSE_RECIPE_JSON_SCHEMA as unknown as Record<string, unknown>,
        systemPrompt:
          "Extract recipe ingredients into JSON { ingredients: [{ label, grams }] }. Convert common household measures (cups, tbsp, tsp, pieces) into realistic gram weights. Return JSON matching the schema only.",
        // Privacy: send ONLY recipeText. Never send user identity, profile, sleep, weight, or heart-rate data.
        prompt: recipeText,
      });

      const ingredients = validateParsedIngredients(reply.data);
      return { ok: true, model: reply.model, ingredients };
    } catch (error) {
      if (error instanceof OpenRouterGuardError) {
        return { ok: false, reason: error.code, message: error.message };
      }
      return {
        ok: false,
        reason: "unavailable",
        message: "AI recipe parser is unavailable. Add ingredients manually.",
      };
    }
  },
});

export const estimateFoodNutrients = action({
  args: { label: v.string() },
  handler: async (ctx, args): Promise<EstimateFoodResult> => {
    const userId = await requireUser(ctx);
    const label = args.label.trim();
    if (!label) {
      throw new ConvexError("Enter a food name to estimate");
    }

    let models: string[];
    try {
      models = parseFreeModelList(process.env.OPENROUTER_MODELS);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Only :free OpenRouter models are allowed.";
      return { ok: false, reason: "paid_model_refused", message: msg };
    }

    if (!checkAndRecordAiQuota(userId, Date.now())) {
      return {
        ok: false,
        reason: "rate_limit",
        message:
          "Free AI limit reached (20 requests/min or 50/day). Enter nutrients manually.",
      };
    }

    try {
      const reply = await requestOpenRouterJson({
        apiKey: process.env.OPENROUTER_API_KEY,
        models,
        schemaName: "food_per_100g",
        schema: ESTIMATE_NUTRIENTS_JSON_SCHEMA as unknown as Record<
          string,
          unknown
        >,
        systemPrompt:
          "Estimate nutrition per 100g for the given food. Units: kcal (kcal), protein/carbs/fat/fibre/sugar/satFat (g), sodium/calcium/iron/potassium (mg). Use null for any unknown nutrient, never guess 0 when unknown.",
        // Privacy: send ONLY the ingredient label string.
        prompt: label,
      });

      const estimated = validateEstimatedNutrients(reply.data);
      const food: Doc<"foods"> = await ctx.runMutation(
        internal.nutrition.upsertFoodInternal,
        {
          userId,
          name: estimated.name,
          source: "ai",
          per100g: estimated.per100g,
        },
      );
      return { ok: true, model: reply.model, food };
    } catch (error) {
      if (error instanceof OpenRouterGuardError) {
        return { ok: false, reason: error.code, message: error.message };
      }
      return {
        ok: false,
        reason: "unavailable",
        message: "AI nutrient estimator is unavailable. Enter nutrients manually.",
      };
    }
  },
});
