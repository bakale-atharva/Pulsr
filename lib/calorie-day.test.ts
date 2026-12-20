import { describe, expect, it } from "vitest";
import { dayTargetForDate, summarizeMealsByType } from "./calorie-day";
import { unknownNutrients, zeroNutrients, type Nutrients } from "./nutrients";

const baseProfile = {
  weightKg: 53.7,
  bodyFatPct: 18,
  surplusMin: 200,
  surplusMax: 400,
  planStartDate: "2026-12-01",
};

describe("dayTargetForDate", () => {
  it("treats day 3 as a rest day and other active days as training days", () => {
    // 2026-12-01 = day 1 (training)
    const day1 = dayTargetForDate(baseProfile, "2026-12-01", []);
    expect(day1.planDay).toBe(1);
    expect(day1.planWeek).toBe(1);
    expect(day1.isRest).toBe(false);
    expect(day1.minKcal).toBe(2480);
    expect(day1.maxKcal).toBe(2680);
    expect(day1.proteinG).toBe(97);

    // 2026-12-03 = day 3 (rest)
    const day3 = dayTargetForDate(baseProfile, "2026-12-03", []);
    expect(day3.planDay).toBe(3);
    expect(day3.isRest).toBe(true);
    expect(day3.minKcal).toBe(2020);
    expect(day3.maxKcal).toBe(2220);

    // 2026-12-08 = day 1 of week 2 (training)
    const day8 = dayTargetForDate(baseProfile, "2026-12-08", []);
    expect(day8.planDay).toBe(1);
    expect(day8.planWeek).toBe(2);
    expect(day8.isRest).toBe(false);
  });

  it("treats paused days as rest days and shifts later plan days by pause length", () => {
    const pauses = [{ startDate: "2026-12-02", endDate: "2026-12-04" }];

    // During pause -> rest day
    const paused = dayTargetForDate(baseProfile, "2026-12-03", pauses);
    expect(paused.isRest).toBe(true);
    expect(paused.paused).toBe(true);
    expect(paused.minKcal).toBe(2020);
    expect(paused.maxKcal).toBe(2220);

    // 2026-12-05: 4 calendar days since start, 3 paused days -> activeDays = 1 -> planDay = 2
    const resumed = dayTargetForDate(baseProfile, "2026-12-05", pauses);
    expect(resumed.paused).toBe(false);
    expect(resumed.planDay).toBe(2);
    expect(resumed.isRest).toBe(false);
  });

  it("respects calorieOverride on both training and rest days", () => {
    const override = dayTargetForDate(
      { ...baseProfile, calorieOverride: 2550 },
      "2026-12-03",
      [],
    );
    expect(override.minKcal).toBe(2550);
    expect(override.maxKcal).toBe(2550);
    expect(override.usingOverride).toBe(true);
  });
});

describe("summarizeMealsByType", () => {
  it("groups meals and computes day totals while preserving null nutrients", () => {
    const complete: Nutrients = {
      ...zeroNutrients(),
      kcal: 500,
      protein: 35,
      carbs: 60,
      fat: 12,
    };
    const partial: Nutrients = {
      ...unknownNutrients(),
      kcal: 300,
      protein: 20,
      carbs: 30,
      fat: 10,
    };

    const summary = summarizeMealsByType([
      { meal: "breakfast", nutrients: complete, hasEstimate: false },
      { meal: "lunch", nutrients: partial, hasEstimate: true },
    ]);

    expect(summary.total.kcal).toBe(800);
    expect(summary.total.protein).toBe(55);
    expect(summary.total.potassium).toBeNull();
    expect(summary.hasEstimate).toBe(true);
    expect(summary.isComplete).toBe(false);
    expect(summary.counts.breakfast).toBe(1);
    expect(summary.counts.lunch).toBe(1);
    expect(summary.counts.dinner).toBe(0);
    expect(summary.counts.snack).toBe(0);
  });
});
