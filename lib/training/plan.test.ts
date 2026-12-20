import { describe, expect, it } from "vitest";
import {
  CARDIO_DAYS,
  DAY_WARMUP_CIRCUIT,
  MOBILITY_MOVEMENTS,
  PLAN_DAYS,
  STEP_TARGETS,
  TRAINING_EXERCISES,
  exercisesForDay,
  getExerciseById,
  getPlanDay,
} from "./plan";

describe("training plan", () => {
  it("defines the 7-day sequence in exact order", () => {
    expect(PLAN_DAYS).toHaveLength(7);
    expect(PLAN_DAYS.map((d) => d.planDay)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(PLAN_DAYS.map((d) => d.category)).toEqual([
      "cardio",
      "lift",
      "rest",
      "lift",
      "cardio",
      "cardio",
      "lift",
    ]);
    expect(PLAN_DAYS.filter((d) => d.mobility).map((d) => d.planDay)).toEqual([
      1, 3, 6,
    ]);
  });

  it("contains all 22 exercise rows across days 2, 4, and 7 with exact ids and set targets", () => {
    expect(TRAINING_EXERCISES).toHaveLength(22);

    const day2 = exercisesForDay(2);
    expect(day2.map((e) => e.id)).toEqual([
      "quad-squat",
      "quad-extension",
      "ham-rdl",
      "ham-curl",
      "calf-standing",
      "calf-seated",
    ]);
    expect(day2.every((e) => e.targetSetsMin === 2 && e.targetSetsMax === 2)).toBe(true);

    const day4 = exercisesForDay(4);
    expect(day4.map((e) => e.id)).toEqual([
      "chest-press",
      "chest-fly",
      "back-row-inverted",
      "back-row-db",
      "lat-pullover",
      "abs-leg-raise",
      "neck",
    ]);
    expect(day4.find((e) => e.id === "abs-leg-raise")).toMatchObject({
      targetSetsMin: 2,
      targetSetsMax: 3,
      optional: false,
    });
    expect(day4.find((e) => e.id === "neck")).toMatchObject({
      optional: true,
      targetSetsMin: 2,
      targetSetsMax: 2,
    });

    const day7 = exercisesForDay(7);
    expect(day7.map((e) => e.id)).toEqual([
      "shoulder-press",
      "lateral-raise",
      "rear-delt",
      "biceps-row",
      "biceps-curl",
      "triceps-dip",
      "triceps-extension",
      "abs-leg-raise",
      "forearms",
    ]);
    expect(day7.find((e) => e.id === "rear-delt")).toMatchObject({
      mustDo: true,
      optional: false,
      targetSetsMin: 2,
      targetSetsMax: 2,
    });
    expect(day7.find((e) => e.id === "abs-leg-raise")).toMatchObject({
      targetSetsMin: 2,
      targetSetsMax: 2,
    });
    expect(day7.find((e) => e.id === "forearms")).toMatchObject({
      optional: true,
      targetSetsMin: 3,
      targetSetsMax: 4,
    });
  });

  it("includes gym flags on harder gym-only variations", () => {
    const chest = getExerciseById("chest-press", 4);
    expect(chest?.variations.map((v) => v.requiresGym)).toEqual([
      false,
      false,
      true,
    ]);

    const squat = getExerciseById("quad-squat", 2);
    expect(squat?.variations.map((v) => v.requiresGym)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("defines cardio, mobility, warm-up, and step references", () => {
    expect(Object.keys(CARDIO_DAYS).map(Number)).toEqual([1, 5, 6]);
    expect(CARDIO_DAYS[6].options).toHaveLength(4);
    expect(MOBILITY_MOVEMENTS.map((m) => m.id)).toEqual([
      "sumo-squat-reach",
      "hip-flexor",
      "reverse-tabletop",
      "founder",
    ]);
    expect(DAY_WARMUP_CIRCUIT.items).toHaveLength(3);
    expect(STEP_TARGETS).toEqual({ good: 7000, better: 10000 });
    expect(getPlanDay(3).isRest).toBe(true);
  });
});
