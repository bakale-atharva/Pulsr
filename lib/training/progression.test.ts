import { describe, expect, it } from "vitest";
import { getExerciseById } from "./plan";
import {
  evaluateExerciseProgression,
  repCeilingForType,
  restRangeForType,
} from "./progression";

describe("training progression", () => {
  it("uses 12 for compound and 15 for isolation/core/optional ceilings", () => {
    expect(repCeilingForType("compound")).toBe(12);
    expect(repCeilingForType("isolation")).toBe(15);
    expect(repCeilingForType("core")).toBe(15);
    expect(repCeilingForType("optional")).toBe(15);
  });

  it("returns rest intervals for warmup, compound, and isolation", () => {
    expect(restRangeForType("compound", true)).toMatchObject({
      minSec: 60,
      maxSec: 120,
      defaultSec: 90,
    });
    expect(restRangeForType("compound", false)).toMatchObject({
      minSec: 180,
      maxSec: 300,
      defaultSec: 240,
    });
    expect(restRangeForType("isolation", false)).toMatchObject({
      minSec: 90,
      maxSec: 180,
      defaultSec: 120,
    });
  });

  it("shows last session numbers as the target to beat", () => {
    const squat = getExerciseById("quad-squat", 2)!;
    const res = evaluateExerciseProgression({
      exercise: squat,
      phase: 2,
      todayLogs: [],
      previousSessions: [
        {
          date: "2026-12-10",
          sets: [
            { variation: "Goblet squat (5 kg)", weightKg: 5, reps: 10, warmup: false, painful: false },
            { variation: "Goblet squat (5 kg)", weightKg: 5, reps: 9, warmup: false, painful: false },
          ],
        },
      ],
    });

    expect(res.lastTarget).toMatchObject({
      date: "2026-12-10",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: [10, 9],
    });
    expect(res.suggestions).toEqual([]);
  });

  it("suggests next variation when both sets reach ceiling, and offers home high-rep alternative if gym-only", () => {
    const squat = getExerciseById("quad-squat", 2)!;
    const homeStep = evaluateExerciseProgression({
      exercise: squat,
      phase: 2,
      todayLogs: [
        { variation: "Goblet squat (5 kg)", weightKg: 5, reps: 12, warmup: false, painful: false },
        { variation: "Goblet squat (5 kg)", weightKg: 5, reps: 12, warmup: false, painful: false },
      ],
      previousSessions: [],
    });
    expect(homeStep.suggestions.some((s) => s.code === "next-variation")).toBe(true);
    expect(homeStep.suggestions.find((s) => s.code === "next-variation")).toMatchObject({
      nextVariation: "Bulgarian split squat (5 kg each hand)",
    });

    const gymStep = evaluateExerciseProgression({
      exercise: squat,
      phase: 2,
      todayLogs: [
        {
          variation: "Bulgarian split squat (5 kg each hand)",
          weightKg: 10,
          reps: 12,
          warmup: false,
          painful: false,
        },
        {
          variation: "Bulgarian split squat (5 kg each hand)",
          weightKg: 10,
          reps: 13,
          warmup: false,
          painful: false,
        },
      ],
      previousSessions: [],
    });
    expect(gymStep.suggestions.some((s) => s.code === "next-variation-gym")).toBe(true);
    expect(gymStep.suggestions.find((s) => s.code === "next-variation-gym")?.homeAlternative).toBeTruthy();
    expect(gymStep.suggestions.some((s) => s.code === "increase-weight")).toBe(true);
  });

  it("suggests more reps up to 30 when ceiling reached with no harder variation", () => {
    const standingCalf = getExerciseById("calf-standing", 2)!;
    const res = evaluateExerciseProgression({
      exercise: standingCalf,
      phase: 2,
      todayLogs: [
        {
          variation: "Single-leg standing calf raise on a step, holding 5 kg",
          weightKg: 5,
          reps: 15,
          warmup: false,
          painful: false,
        },
        {
          variation: "Single-leg standing calf raise on a step, holding 5 kg",
          weightKg: 5,
          reps: 16,
          warmup: false,
          painful: false,
        },
      ],
      previousSessions: [],
    });
    expect(res.suggestions.some((s) => s.code === "more-reps")).toBe(true);
  });

  it("suggests cutting a set after 2 weeks of no progress, and a week off after 3 weeks", () => {
    const curl = getExerciseById("biceps-curl", 7)!;
    const baseSet = [
      { variation: "Dumbbell curl or hammer curl", weightKg: 5, reps: 11, warmup: false, painful: false },
      { variation: "Dumbbell curl or hammer curl", weightKg: 5, reps: 10, warmup: false, painful: false },
    ];

    const twoWeeks = evaluateExerciseProgression({
      exercise: curl,
      phase: 2,
      todayLogs: [],
      previousSessions: [
        { date: "2026-12-01", sets: baseSet },
        { date: "2026-12-08", sets: baseSet },
        { date: "2026-12-15", sets: baseSet },
      ],
    });
    expect(twoWeeks.suggestions.some((s) => s.code === "cut-set")).toBe(true);

    const threeWeeks = evaluateExerciseProgression({
      exercise: curl,
      phase: 2,
      todayLogs: [],
      previousSessions: [
        { date: "2026-12-01", sets: baseSet },
        { date: "2026-12-08", sets: baseSet },
        { date: "2026-12-15", sets: baseSet },
        { date: "2026-12-22", sets: baseSet },
      ],
    });
    expect(threeWeeks.suggestions.some((s) => s.code === "take-week-off")).toBe(true);
  });

  it("suggests stopping immediately when joint pain is marked", () => {
    const press = getExerciseById("shoulder-press", 7)!;
    const res = evaluateExerciseProgression({
      exercise: press,
      phase: 2,
      todayLogs: [
        { variation: "Dumbbell overhead press", weightKg: 5, reps: 6, warmup: false, painful: true },
      ],
      previousSessions: [],
    });
    expect(res.suggestions[0]).toMatchObject({
      code: "joint-pain",
      severity: "warn",
    });
  });
});
