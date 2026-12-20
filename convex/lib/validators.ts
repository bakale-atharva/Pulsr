import { v } from "convex/values";

export const hrFormulaValidator = v.union(v.literal("men"), v.literal("women"));

export const nutrientValidator = v.union(v.number(), v.null());

export const nutrientsValidator = v.object({
  kcal: nutrientValidator,
  protein: nutrientValidator,
  carbs: nutrientValidator,
  fat: nutrientValidator,
  fibre: nutrientValidator,
  sugar: nutrientValidator,
  satFat: nutrientValidator,
  sodium: nutrientValidator,
  calcium: nutrientValidator,
  iron: nutrientValidator,
  potassium: nutrientValidator,
});

export const mealValidator = v.union(
  v.literal("breakfast"),
  v.literal("lunch"),
  v.literal("dinner"),
  v.literal("snack"),
);

export const sourceValidator = v.union(v.literal("manual"), v.literal("screenshot"));

export const sleepStageValidator = v.union(
  v.literal("awake"),
  v.literal("light"),
  v.literal("rem"),
  v.literal("deep"),
);
