export const NUTRIENT_KEYS = [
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
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

export type Nutrients = Record<NutrientKey, number | null>;

export const NUTRIENT_META: Record<
  NutrientKey,
  { label: string; unit: string; decimals: number }
> = {
  kcal: { label: "Calories", unit: "kcal", decimals: 0 },
  protein: { label: "Protein", unit: "g", decimals: 1 },
  carbs: { label: "Carbs", unit: "g", decimals: 1 },
  fat: { label: "Fat", unit: "g", decimals: 1 },
  fibre: { label: "Fibre", unit: "g", decimals: 1 },
  sugar: { label: "Sugar", unit: "g", decimals: 1 },
  satFat: { label: "Sat. fat", unit: "g", decimals: 1 },
  sodium: { label: "Sodium", unit: "mg", decimals: 0 },
  calcium: { label: "Calcium", unit: "mg", decimals: 0 },
  iron: { label: "Iron", unit: "mg", decimals: 1 },
  potassium: { label: "Potassium", unit: "mg", decimals: 0 },
};

export function unknownNutrients(): Nutrients {
  return {
    kcal: null,
    protein: null,
    carbs: null,
    fat: null,
    fibre: null,
    sugar: null,
    satFat: null,
    sodium: null,
    calcium: null,
    iron: null,
    potassium: null,
  };
}

export function zeroNutrients(): Nutrients {
  return {
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fibre: 0,
    sugar: 0,
    satFat: 0,
    sodium: 0,
    calcium: 0,
    iron: 0,
    potassium: 0,
  };
}

export function isCompleteNutrients(nutrients: Nutrients): boolean {
  return NUTRIENT_KEYS.every((key) => {
    const value = nutrients[key];
    return typeof value === "number" && Number.isFinite(value);
  });
}

export function incompleteNutrientKeys(nutrients: Nutrients): NutrientKey[] {
  return NUTRIENT_KEYS.filter((key) => {
    const value = nutrients[key];
    return typeof value !== "number" || !Number.isFinite(value);
  });
}

export type UsdaFoodNutrient = {
  nutrientId?: number;
  value?: number;
  amount?: number;
  unitName?: string;
  nutrient?: {
    id?: number;
    unitName?: string;
  };
};

const USDA_ID_TO_KEY: Record<number, Exclude<NutrientKey, "kcal">> = {
  1003: "protein",
  1005: "carbs",
  1004: "fat",
  1079: "fibre",
  2000: "sugar",
  1258: "satFat",
  1093: "sodium",
  1087: "calcium",
  1089: "iron",
  1092: "potassium",
};

const ENERGY_PRIORITY = [1008, 2047, 2048] as const;

function normalizeEnergy(amount: number, unitName?: string): number {
  const unit = unitName?.trim().toLowerCase();
  if (unit === "kj") {
    return amount / 4.184;
  }
  return amount;
}

/**
 * Parses USDA FoodData Central nutrients (both search and detail shapes).
 * Unknown/missing nutrients remain `null`, never `0`.
 */
export function parseUsdaFoodNutrients(
  foodNutrients: readonly UsdaFoodNutrient[],
): Nutrients {
  const result = unknownNutrients();
  const energyById = new Map<number, { amount: number; unitName?: string }>();

  for (const item of foodNutrients) {
    const id = item.nutrientId ?? item.nutrient?.id;
    const rawAmount = item.value ?? item.amount;
    const unitName = item.unitName ?? item.nutrient?.unitName;

    if (
      typeof id !== "number" ||
      typeof rawAmount !== "number" ||
      !Number.isFinite(rawAmount) ||
      rawAmount < 0
    ) {
      continue;
    }

    if (id === 1008 || id === 2047 || id === 2048) {
      const existing = energyById.get(id);
      const isKcal = unitName?.trim().toLowerCase() === "kcal";
      if (!existing || isKcal) {
        energyById.set(id, { amount: rawAmount, unitName });
      }
      continue;
    }

    const key = USDA_ID_TO_KEY[id];
    if (key && result[key] === null) {
      result[key] = rawAmount;
    }
  }

  for (const energyId of ENERGY_PRIORITY) {
    const match = energyById.get(energyId);
    if (match) {
      result.kcal = normalizeEnergy(match.amount, match.unitName);
      break;
    }
  }

  return result;
}

export function scaleNutrients(nutrients: Nutrients, factor: number): Nutrients {
  if (!Number.isFinite(factor) || factor < 0) {
    return unknownNutrients();
  }
  const scaled = unknownNutrients();
  for (const key of NUTRIENT_KEYS) {
    const value = nutrients[key];
    scaled[key] =
      typeof value === "number" && Number.isFinite(value)
        ? value * factor
        : null;
  }
  return scaled;
}

/**
 * Sums ingredient nutrients (each `per100g` scaled by `grams / 100`).
 * If any ingredient has `null` for a nutrient, the total for that nutrient is `null`.
 */
export function sumIngredientNutrients(
  ingredients: ReadonlyArray<{ grams: number; per100g: Nutrients }>,
): Nutrients {
  if (ingredients.length === 0) {
    return unknownNutrients();
  }
  const total = unknownNutrients();
  for (const key of NUTRIENT_KEYS) {
    let sum = 0;
    let complete = true;
    for (const ingredient of ingredients) {
      const per100gValue = ingredient.per100g[key];
      if (
        typeof per100gValue !== "number" ||
        !Number.isFinite(per100gValue) ||
        !Number.isFinite(ingredient.grams) ||
        ingredient.grams < 0
      ) {
        complete = false;
        break;
      }
      sum += per100gValue * (ingredient.grams / 100);
    }
    total[key] = complete ? sum : null;
  }
  return total;
}

export function perServingNutrients(
  total: Nutrients,
  servings: number,
): Nutrients {
  if (!Number.isFinite(servings) || servings <= 0) {
    return unknownNutrients();
  }
  const perServing = unknownNutrients();
  for (const key of NUTRIENT_KEYS) {
    const value = total[key];
    perServing[key] =
      typeof value === "number" && Number.isFinite(value)
        ? value / servings
        : null;
  }
  return perServing;
}

/**
 * Sums logged meal snapshots for a day.
 * Returns all zeros when `meals` is empty; preserves `null` if any meal is missing a nutrient.
 */
export function sumMealNutrients(meals: ReadonlyArray<Nutrients>): Nutrients {
  if (meals.length === 0) {
    return zeroNutrients();
  }
  const total = unknownNutrients();
  for (const key of NUTRIENT_KEYS) {
    let sum = 0;
    let complete = true;
    for (const meal of meals) {
      const value = meal[key];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        complete = false;
        break;
      }
      sum += value;
    }
    total[key] = complete ? sum : null;
  }
  return total;
}

export function formatNutrientAmount(
  value: number | null,
  unit: string,
  decimals = 1,
): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "incomplete";
  }
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: decimals,
  }).format(value);
  return `${formatted} ${unit}`;
}
