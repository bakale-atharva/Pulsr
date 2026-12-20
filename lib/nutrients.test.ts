import { describe, expect, it } from "vitest";
import {
  NUTRIENT_KEYS,
  unknownNutrients,
  zeroNutrients,
  isCompleteNutrients,
  incompleteNutrientKeys,
  parseUsdaFoodNutrients,
  sumIngredientNutrients,
  perServingNutrients,
  sumMealNutrients,
  scaleNutrients,
  formatNutrientAmount,
  type Nutrients,
} from "./nutrients";

const completePer100g: Nutrients = {
  kcal: 200,
  protein: 25,
  carbs: 10,
  fat: 6,
  fibre: 2,
  sugar: 1,
  satFat: 1.5,
  sodium: 120,
  calcium: 40,
  iron: 1.2,
  potassium: 350,
};

describe("NUTRIENT_KEYS", () => {
  it("contains all 11 schema nutrient keys", () => {
    expect(NUTRIENT_KEYS).toEqual([
      "kcal",
      "protein",
      "carbs",
      "fat",
      "fibre",
      "sugar",
      "satFat",
      "sodium",
      "calcium",
      "iron",
      "potassium",
    ]);
  });
});

describe("unknownNutrients & completeness", () => {
  it("represents unknown nutrients as null, never 0", () => {
    const empty = unknownNutrients();
    for (const key of NUTRIENT_KEYS) {
      expect(empty[key]).toBeNull();
    }
    expect(isCompleteNutrients(empty)).toBe(false);
    expect(incompleteNutrientKeys(empty)).toEqual([...NUTRIENT_KEYS]);
  });

  it("reports complete when all 11 nutrients are finite numbers (including 0)", () => {
    const zeros = zeroNutrients();
    expect(isCompleteNutrients(zeros)).toBe(true);
    expect(incompleteNutrientKeys(zeros)).toEqual([]);
  });

  it("reports partial nutrients as incomplete for the missing keys", () => {
    const partial: Nutrients = {
      ...completePer100g,
      potassium: null,
      fibre: null,
    };
    expect(isCompleteNutrients(partial)).toBe(false);
    expect(incompleteNutrientKeys(partial)).toEqual(["fibre", "potassium"]);
  });
});

describe("parseUsdaFoodNutrients", () => {
  it("parses USDA search-style nutrientId/value items", () => {
    const parsed = parseUsdaFoodNutrients([
      { nutrientId: 1008, unitName: "KCAL", value: 165 },
      { nutrientId: 1003, unitName: "G", value: 31 },
      { nutrientId: 1005, unitName: "G", value: 0 },
      { nutrientId: 1004, unitName: "G", value: 3.6 },
      { nutrientId: 1079, unitName: "G", value: 0 },
      { nutrientId: 2000, unitName: "G", value: 0 },
      { nutrientId: 1258, unitName: "G", value: 1 },
      { nutrientId: 1093, unitName: "MG", value: 74 },
      { nutrientId: 1087, unitName: "MG", value: 15 },
      { nutrientId: 1089, unitName: "MG", value: 1.04 },
      { nutrientId: 1092, unitName: "MG", value: 256 },
    ]);

    expect(parsed).toEqual({
      kcal: 165,
      protein: 31,
      carbs: 0,
      fat: 3.6,
      fibre: 0,
      sugar: 0,
      satFat: 1,
      sodium: 74,
      calcium: 15,
      iron: 1.04,
      potassium: 256,
    });
    expect(isCompleteNutrients(parsed)).toBe(true);
  });

  it("parses USDA detail-style nested nutrient.id/amount items", () => {
    const parsed = parseUsdaFoodNutrients([
      { nutrient: { id: 1008, unitName: "kcal" }, amount: 89 },
      { nutrient: { id: 1003, unitName: "g" }, amount: 1.09 },
      { nutrient: { id: 1005, unitName: "g" }, amount: 22.84 },
      { nutrient: { id: 1004, unitName: "g" }, amount: 0.33 },
      { nutrient: { id: 1079, unitName: "g" }, amount: 2.6 },
      { nutrient: { id: 2000, unitName: "g" }, amount: 12.23 },
      { nutrient: { id: 1258, unitName: "g" }, amount: 0.112 },
      { nutrient: { id: 1093, unitName: "mg" }, amount: 1 },
      { nutrient: { id: 1087, unitName: "mg" }, amount: 5 },
      { nutrient: { id: 1089, unitName: "mg" }, amount: 0.26 },
      { nutrient: { id: 1092, unitName: "mg" }, amount: 358 },
    ]);

    expect(parsed.kcal).toBe(89);
    expect(parsed.potassium).toBe(358);
    expect(isCompleteNutrients(parsed)).toBe(true);
  });

  it("falls back to Atwater energy 2047 and 2048 when 1008 is absent", () => {
    const from2047 = parseUsdaFoodNutrients([
      { nutrientId: 2047, unitName: "kcal", value: 210 },
      { nutrientId: 2048, unitName: "kcal", value: 205 },
    ]);
    expect(from2047.kcal).toBe(210);

    const from2048 = parseUsdaFoodNutrients([
      { nutrientId: 2048, unitName: "kcal", value: 205 },
    ]);
    expect(from2048.kcal).toBe(205);

    const prefers1008 = parseUsdaFoodNutrients([
      { nutrientId: 2047, unitName: "kcal", value: 210 },
      { nutrientId: 1008, unitName: "kcal", value: 198 },
    ]);
    expect(prefers1008.kcal).toBe(198);
  });

  it("keeps missing USDA nutrients as null instead of 0", () => {
    const parsed = parseUsdaFoodNutrients([
      { nutrientId: 1008, unitName: "kcal", value: 100 },
      { nutrientId: 1003, unitName: "g", value: 10 },
    ]);
    expect(parsed.kcal).toBe(100);
    expect(parsed.protein).toBe(10);
    expect(parsed.carbs).toBeNull();
    expect(parsed.sodium).toBeNull();
    expect(isCompleteNutrients(parsed)).toBe(false);
  });
});

describe("sumIngredientNutrients and perServingNutrients", () => {
  it("computes recipe total as the sum of scaled ingredients and per serving as total / servings", () => {
    const oats: Nutrients = {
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
    const milk: Nutrients = {
      kcal: 61,
      protein: 3.2,
      carbs: 4.8,
      fat: 3.3,
      fibre: 0,
      sugar: 5.1,
      satFat: 1.9,
      sodium: 43,
      calcium: 113,
      iron: 0.03,
      potassium: 132,
    };

    const total = sumIngredientNutrients([
      { grams: 100, per100g: oats },
      { grams: 200, per100g: milk },
    ]);

    expect(total.kcal).toBeCloseTo(389 + 122, 6);
    expect(total.protein).toBeCloseTo(16.9 + 6.4, 6);
    expect(total.calcium).toBeCloseTo(54 + 226, 6);
    expect(isCompleteNutrients(total)).toBe(true);

    const perServing = perServingNutrients(total, 2);
    expect(perServing.kcal).toBeCloseTo((389 + 122) / 2, 6);
    expect(perServing.protein).toBeCloseTo((16.9 + 6.4) / 2, 6);
  });

  it("propagates null when any ingredient is missing a nutrient", () => {
    const incompleteFood: Nutrients = {
      ...completePer100g,
      potassium: null,
    };

    const total = sumIngredientNutrients([
      { grams: 150, per100g: completePer100g },
      { grams: 50, per100g: incompleteFood },
    ]);

    expect(total.kcal).toBeCloseTo(200 * 1.5 + 200 * 0.5, 6);
    expect(total.potassium).toBeNull();
    expect(isCompleteNutrients(total)).toBe(false);

    const perServing = perServingNutrients(total, 2);
    expect(perServing.kcal).toBeCloseTo(200, 6);
    expect(perServing.potassium).toBeNull();
  });

  it("returns unknown nutrients for an empty ingredient list or invalid servings", () => {
    expect(sumIngredientNutrients([])).toEqual(unknownNutrients());
    expect(perServingNutrients(completePer100g, 0)).toEqual(unknownNutrients());
    expect(perServingNutrients(completePer100g, -2)).toEqual(unknownNutrients());
  });
});

describe("sumMealNutrients & scaleNutrients", () => {
  it("returns zero nutrients when no meals are logged", () => {
    expect(sumMealNutrients([])).toEqual(zeroNutrients());
  });

  it("sums logged meals and leaves any nutrient containing null as null", () => {
    const mealA = completePer100g;
    const mealB: Nutrients = {
      ...completePer100g,
      iron: null,
    };
    const total = sumMealNutrients([mealA, mealB]);
    expect(total.kcal).toBe(400);
    expect(total.protein).toBe(50);
    expect(total.iron).toBeNull();
  });

  it("scales nutrients while preserving null", () => {
    const scaled = scaleNutrients({ ...completePer100g, sugar: null }, 1.5);
    expect(scaled.kcal).toBe(300);
    expect(scaled.sugar).toBeNull();
  });
});

describe("formatNutrientAmount", () => {
  it("shows incomplete for null and formats numbers cleanly", () => {
    expect(formatNutrientAmount(null, "mg")).toBe("incomplete");
    expect(formatNutrientAmount(0, "g")).toBe("0 g");
    expect(formatNutrientAmount(97.4, "g")).toBe("97.4 g");
    expect(formatNutrientAmount(2480, "kcal", 0)).toBe("2,480 kcal");
  });
});
