import { addDays, diffDays, type LocalDate } from "./dates";
import { calculateEnergyTargets } from "./health/energy";
import {
  isCompleteNutrients,
  sumMealNutrients,
  type Nutrients,
} from "./nutrients";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export type PlanPauseSpan = {
  startDate: string;
  endDate: string;
};

export type DayTarget = {
  isRest: boolean;
  paused: boolean;
  planDay: number | null;
  planWeek: number | null;
  minKcal: number;
  maxKcal: number;
  proteinG: number;
  usingOverride: boolean;
};

export function isDatePaused(
  date: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): boolean {
  return pauses.some(
    (pause) => date >= pause.startDate && date <= pause.endDate,
  );
}

function countPausedDaysBefore(
  startDate: LocalDate,
  endExclusive: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): number {
  if (endExclusive <= startDate || pauses.length === 0) return 0;

  // Clip pauses to [startDate, endExclusive) and merge overlapping intervals.
  const intervals: Array<{ start: string; end: string }> = [];
  const lastIncluded = addDays(endExclusive, -1);

  for (const pause of pauses) {
    const start = pause.startDate > startDate ? pause.startDate : startDate;
    const end = pause.endDate < lastIncluded ? pause.endDate : lastIncluded;
    if (start <= end) {
      intervals.push({ start, end });
    }
  }
  if (intervals.length === 0) return 0;

  intervals.sort((a, b) => a.start.localeCompare(b.start));
  const merged: Array<{ start: string; end: string }> = [intervals[0]];
  for (let i = 1; i < intervals.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = intervals[i];
    if (curr.start <= addDays(prev.end, 1)) {
      if (curr.end > prev.end) {
        prev.end = curr.end;
      }
    } else {
      merged.push({ ...curr });
    }
  }

  let total = 0;
  for (const interval of merged) {
    total += diffDays(interval.start, interval.end) + 1;
  }
  return total;
}

export function dayTargetForDate(
  profile: {
    weightKg: number;
    bodyFatPct: number;
    surplusMin: number;
    surplusMax: number;
    calorieOverride?: number;
    planStartDate: string;
  },
  date: LocalDate,
  pauses: ReadonlyArray<PlanPauseSpan>,
): DayTarget {
  const energy = calculateEnergyTargets({
    weightKg: profile.weightKg,
    bodyFatPct: profile.bodyFatPct,
    surplusMin: profile.surplusMin,
    surplusMax: profile.surplusMax,
    ...(profile.calorieOverride === undefined
      ? {}
      : { calorieOverride: profile.calorieOverride }),
  });

  const paused = isDatePaused(date, pauses);
  if (paused) {
    return {
      isRest: true,
      paused: true,
      planDay: null,
      planWeek: null,
      minKcal: energy.rest.min,
      maxKcal: energy.rest.max,
      proteinG: energy.proteinG,
      usingOverride: energy.usingOverride,
    };
  }

  if (date < profile.planStartDate) {
    return {
      isRest: true,
      paused: false,
      planDay: null,
      planWeek: null,
      minKcal: energy.rest.min,
      maxKcal: energy.rest.max,
      proteinG: energy.proteinG,
      usingOverride: energy.usingOverride,
    };
  }

  const totalDays = diffDays(profile.planStartDate, date);
  const pausedBefore = countPausedDaysBefore(
    profile.planStartDate,
    date,
    pauses,
  );
  const activeDays = Math.max(0, totalDays - pausedBefore);
  const planDay = (activeDays % 7) + 1;
  const planWeek = Math.floor(activeDays / 7) + 1;
  const isRest = planDay === 3;
  const range = isRest ? energy.rest : energy.training;

  return {
    isRest,
    paused: false,
    planDay,
    planWeek,
    minKcal: range.min,
    maxKcal: range.max,
    proteinG: energy.proteinG,
    usingOverride: energy.usingOverride,
  };
}

export function summarizeMealsByType<
  T extends { meal: MealType; nutrients: Nutrients; hasEstimate: boolean },
>(meals: ReadonlyArray<T>) {
  const grouped: Record<MealType, T[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };
  let hasEstimate = false;

  for (const meal of meals) {
    grouped[meal.meal].push(meal);
    if (meal.hasEstimate) {
      hasEstimate = true;
    }
  }

  const total = sumMealNutrients(meals.map((meal) => meal.nutrients));
  const counts: Record<MealType, number> = {
    breakfast: grouped.breakfast.length,
    lunch: grouped.lunch.length,
    dinner: grouped.dinner.length,
    snack: grouped.snack.length,
  };

  return {
    grouped,
    counts,
    total,
    hasEstimate,
    isComplete: isCompleteNutrients(total),
  };
}
