import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { zeroNutrients, type Nutrients } from "../lib/nutrients";

type ViteImportMeta = ImportMeta & {
  glob: (pattern: string) => Record<string, () => Promise<unknown>>;
};

const modules = (import.meta as ViteImportMeta).glob("./**/*.ts");

const profileArgs = {
  birthDate: "2008-01-13",
  hrFormula: "men" as const,
  weightKg: 53.7,
  bodyFatPct: 18,
  planStartDate: "2026-12-20",
  glassMl: 250,
  waterGoal: 8,
  waterMax: 10,
  surplusMin: 200,
  surplusMax: 400,
  timeZone: "Asia/Kolkata",
};

const oatsPer100g: Nutrients = {
  kcal: 389,
  protein: 16.9,
  carbs: 66.3,
  fat: 6.9,
  fibre: 10.6,
  sugar: 0.99,
  satFat: 1.2,
  sodium: 2,
  calcium: 54,
  iron: 4.72,
  potassium: 429,
};

const wheyPer100g: Nutrients = {
  kcal: 400,
  protein: 80,
  carbs: 6,
  fat: 5,
  fibre: 0,
  sugar: 4,
  satFat: 2,
  sodium: 150,
  calcium: 400,
  iron: 0.5,
  potassium: null,
};

async function setupUser(
  t: ReturnType<typeof convexTest>,
  subject = "user_alice",
) {
  const as = t.withIdentity({ subject });
  await as.mutation(api.profiles.save, profileArgs);
  return as;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("calories auth & isolation", () => {
  it("rejects signed-out calls across nutrition, recipes, and meals", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t, "user_alice");
    const food = await alice.mutation(api.nutrition.saveManualFood, {
      name: "Oats",
      per100g: oatsPer100g,
    });
    const recipe = await alice.mutation(api.recipes.create, {
      name: "Bowl",
      servings: 1,
      ingredients: [{ foodId: food!._id, label: "Oats", grams: 100 }],
    });
    const entry = await alice.mutation(api.meals.logFood, {
      at: Date.UTC(2026, 11, 20, 6, 0, 0),
      meal: "breakfast",
      foodId: food!._id,
      grams: 100,
    });

    await expect(t.query(api.nutrition.listFoods, {})).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.nutrition.saveManualFood, { name: "X", per100g: oatsPer100g }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.nutrition.removeFood, { id: food!._id }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.action(api.nutrition.searchUsda, { query: "oats" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.action(api.nutrition.importUsdaFood, { fdcId: 12345 }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.action(api.nutrition.parseRecipeText, { text: "100g oats" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.action(api.nutrition.estimateFoodNutrients, { label: "paneer" }),
    ).rejects.toThrow("Not signed in");

    await expect(t.query(api.recipes.list, {})).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.recipes.get, { id: recipe._id }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.recipes.create, {
        name: "Y",
        servings: 1,
        ingredients: [],
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.recipes.update, {
        id: recipe._id,
        name: "Y",
        servings: 1,
        ingredients: [],
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.recipes.setArchived, { id: recipe._id, archived: true }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.recipes.remove, { id: recipe._id }),
    ).rejects.toThrow("Not signed in");

    await expect(
      t.query(api.meals.day, { date: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.meals.range, {
        startDate: "2026-12-19",
        endDate: "2026-12-20",
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.meals.logRecipe, {
        at: Date.UTC(2026, 11, 20, 6, 0, 0),
        meal: "breakfast",
        recipeId: recipe._id,
        servings: 1,
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.meals.logFood, {
        at: Date.UTC(2026, 11, 20, 6, 0, 0),
        meal: "breakfast",
        foodId: food!._id,
        grams: 100,
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.meals.logManual, {
        at: Date.UTC(2026, 11, 20, 6, 0, 0),
        meal: "snack",
        name: "Bar",
        nutrients: zeroNutrients(),
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.meals.remove, { id: entry!._id }),
    ).rejects.toThrow("Not signed in");
  });

  it("prevents cross-user access to foods, recipes, and meal entries", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t, "user_alice");
    const bob = await setupUser(t, "user_bob");

    const food = await alice.mutation(api.nutrition.saveManualFood, {
      name: "Oats",
      per100g: oatsPer100g,
    });
    const recipe = await alice.mutation(api.recipes.create, {
      name: "Oatmeal",
      servings: 1,
      ingredients: [{ foodId: food!._id, label: "Oats", grams: 80 }],
    });
    const entry = await alice.mutation(api.meals.logRecipe, {
      date: "2026-12-20",
      at: Date.UTC(2026, 11, 20, 6, 0, 0),
      meal: "breakfast",
      recipeId: recipe._id,
      servings: 1,
    });

    expect(await bob.query(api.nutrition.listFoods, {})).toHaveLength(0);
    expect(await bob.query(api.recipes.list, {})).toHaveLength(0);
    const bobDay = await bob.query(api.meals.day, { date: "2026-12-20" });
    expect(bobDay.entries).toHaveLength(0);

    await expect(
      bob.mutation(api.nutrition.removeFood, { id: food!._id }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.query(api.recipes.get, { id: recipe._id }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.mutation(api.recipes.update, {
        id: recipe._id,
        name: "Stolen",
        servings: 1,
        ingredients: [],
      }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.mutation(api.recipes.create, {
        name: "Hijack",
        servings: 1,
        ingredients: [{ foodId: food!._id, label: "Oats", grams: 50 }],
      }),
    ).rejects.toThrow("Ingredient food not found");
    await expect(
      bob.mutation(api.meals.logFood, {
        date: "2026-12-20",
        at: Date.UTC(2026, 11, 20, 8, 0, 0),
        meal: "lunch",
        foodId: food!._id,
        grams: 100,
      }),
    ).rejects.toThrow("Food not found");
    await expect(
      bob.mutation(api.meals.logRecipe, {
        date: "2026-12-20",
        at: Date.UTC(2026, 11, 20, 8, 0, 0),
        meal: "lunch",
        recipeId: recipe._id,
        servings: 1,
      }),
    ).rejects.toThrow("Recipe not found");
    await expect(
      bob.mutation(api.meals.remove, { id: entry!._id }),
    ).rejects.toThrow("Not found");
  });
});

describe("recipes and meal snapshots", () => {
  it("computes recipe total and per-serving, keeps missing nutrients null, and leaves past meals unchanged when a recipe is edited", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t);

    const oats = await alice.mutation(api.nutrition.saveManualFood, {
      name: "Rolled oats",
      per100g: oatsPer100g,
    });
    const whey = await alice.mutation(api.nutrition.saveManualFood, {
      name: "Whey isolate",
      per100g: wheyPer100g,
    });

    const recipe = await alice.mutation(api.recipes.create, {
      name: "Proats",
      servings: 2,
      ingredients: [
        { foodId: oats!._id, label: "Rolled oats", grams: 100 },
        { foodId: whey!._id, label: "Whey isolate", grams: 50 },
      ],
    });

    // Total = 389 + 200 = 589 kcal; protein = 16.9 + 40 = 56.9 g; potassium = null (incomplete)
    expect(recipe.totalNutrients.kcal).toBeCloseTo(589, 5);
    expect(recipe.totalNutrients.protein).toBeCloseTo(56.9, 5);
    expect(recipe.totalNutrients.potassium).toBeNull();
    expect(recipe.isComplete).toBe(false);

    // Per serving = total / 2
    expect(recipe.perServingNutrients.kcal).toBeCloseTo(294.5, 5);
    expect(recipe.perServingNutrients.protein).toBeCloseTo(28.45, 5);
    expect(recipe.perServingNutrients.potassium).toBeNull();

    // Log 1 serving on 2026-12-20
    const logged = await alice.mutation(api.meals.logRecipe, {
      date: "2026-12-20",
      at: Date.UTC(2026, 11, 20, 7, 0, 0),
      meal: "breakfast",
      recipeId: recipe._id,
      servings: 1,
    });
    expect(logged?.nutrients.kcal).toBeCloseTo(294.5, 5);
    expect(logged?.nutrients.protein).toBeCloseTo(28.45, 5);

    // Edit the recipe to double the oats and change servings to 1
    const updated = await alice.mutation(api.recipes.update, {
      id: recipe._id,
      name: "Heavy Proats",
      servings: 1,
      ingredients: [
        { foodId: oats!._id, label: "Rolled oats", grams: 200 },
        { foodId: whey!._id, label: "Whey isolate", grams: 50 },
      ],
    });
    expect(updated.perServingNutrients.kcal).toBeCloseTo(978, 5);

    // Past logged meal remains an unchanged snapshot
    const day = await alice.query(api.meals.day, { date: "2026-12-20" });
    expect(day.entries).toHaveLength(1);
    expect(day.entries[0].name).toBe("Proats");
    expect(day.entries[0].nutrients.kcal).toBeCloseTo(294.5, 5);
    expect(day.entries[0].nutrients.protein).toBeCloseTo(28.45, 5);
    expect(day.summary.total.potassium).toBeNull();
    expect(day.summary.isComplete).toBe(false);
  });

  it("uses day 3 as a rest day target in meals.day and meals.range", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t);

    // planStartDate = 2026-12-20 (day 1), so 2026-12-22 is day 3 (rest)
    const day1 = await alice.query(api.meals.day, { date: "2026-12-20" });
    expect(day1.target.isRest).toBe(false);
    expect(day1.target.minKcal).toBe(2480);
    expect(day1.target.maxKcal).toBe(2680);

    const day3 = await alice.query(api.meals.day, { date: "2026-12-22" });
    expect(day3.target.isRest).toBe(true);
    expect(day3.target.minKcal).toBe(2020);
    expect(day3.target.maxKcal).toBe(2220);

    const range = await alice.query(api.meals.range, {
      startDate: "2026-12-20",
      endDate: "2026-12-22",
    });
    expect(range).toHaveLength(3);
    expect(range[0].isRest).toBe(false);
    expect(range[2].isRest).toBe(true);
  });
});

describe("OpenRouter action guard & USDA caching", () => {
  it("refuses a paid model ID in OPENROUTER_MODELS with no network call", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODELS", "openai/gpt-4o");

    const parsed = await alice.action(api.nutrition.parseRecipeText, {
      text: "100g oats",
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.reason).toBe("paid_model_refused");
    }

    const estimated = await alice.action(api.nutrition.estimateFoodNutrients, {
      label: "paneer",
    });
    expect(estimated.ok).toBe(false);
    if (!estimated.ok) {
      expect(estimated.reason).toBe("paid_model_refused");
    }

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends only recipe text to OpenRouter and caches USDA lookups in foods", async () => {
    const t = convexTest(schema, modules);
    const alice = await setupUser(t);

    vi.stubEnv("OPENROUTER_API_KEY", "or-key");
    vi.stubEnv("OPENROUTER_MODELS", "z-ai/glm-5.3:free");
    vi.stubEnv("USDA_API_KEY", "usda-key");

    const fetchSpy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://openrouter.ai/")) {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const prompt = JSON.stringify(body.messages);
        // Privacy: no profile/health/email strings leaked
        expect(prompt).not.toContain("2008-01-13");
        expect(prompt).not.toContain("53.7");
        expect(prompt).not.toContain("user_alice");
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    name: "Homemade Paneer",
                    per100g: {
                      kcal: 265,
                      protein: 18,
                      carbs: 3.5,
                      fat: 20,
                      fibre: 0,
                      sugar: null,
                      satFat: 12,
                      sodium: null,
                      calcium: 480,
                      iron: null,
                      potassium: null,
                    },
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/foods/search")) {
        return new Response(
          JSON.stringify({
            foods: [
              {
                fdcId: 171077,
                description: "Chicken, broilers or fryers, breast, raw",
                dataType: "SR Legacy",
                foodNutrients: [
                  { nutrientId: 1008, unitName: "KCAL", value: 120 },
                  { nutrientId: 1003, unitName: "G", value: 22.5 },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/food/171077")) {
        return new Response(
          JSON.stringify({
            fdcId: 171077,
            description: "Chicken, broilers or fryers, breast, raw",
            foodNutrients: [
              { nutrient: { id: 1008, unitName: "kcal" }, amount: 120 },
              { nutrient: { id: 1003, unitName: "g" }, amount: 22.5 },
              { nutrient: { id: 1005, unitName: "g" }, amount: 0 },
              { nutrient: { id: 1004, unitName: "g" }, amount: 2.62 },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchSpy);

    const search = await alice.action(api.nutrition.searchUsda, {
      query: "chicken breast",
    });
    expect(search.ok).toBe(true);
    if (search.ok) {
      expect(search.items).toHaveLength(1);
      expect(search.items[0].per100g.kcal).toBe(120);
      expect(search.items[0].per100g.potassium).toBeNull();
    }

    const firstImport = await alice.action(api.nutrition.importUsdaFood, {
      fdcId: 171077,
    });
    expect(firstImport.ok).toBe(true);

    // Second import uses the cached row in `foods` without calling USDA detail again
    const callsBeforeSecond = fetchSpy.mock.calls.length;
    const secondImport = await alice.action(api.nutrition.importUsdaFood, {
      fdcId: 171077,
    });
    expect(secondImport.ok).toBe(true);
    expect(fetchSpy.mock.calls.length).toBe(callsBeforeSecond);

    const estimated = await alice.action(api.nutrition.estimateFoodNutrients, {
      label: "homemade paneer",
    });
    expect(estimated.ok).toBe(true);
    if (estimated.ok) {
      expect(estimated.food.source).toBe("ai");
      expect(estimated.food.per100g.sugar).toBeNull();
    }
  });
});
