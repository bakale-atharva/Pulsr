import { describe, expect, it } from "vitest";
import { calculateEnergyTargets, roundToTen } from "./energy";

const profile = {
  weightKg: 53.7,
  bodyFatPct: 18,
  surplusMin: 200,
  surplusMax: 400,
};

describe("energy", () => {
  it("matches the profile figures in section 6.1", () => {
    const targets = calculateEnergyTargets(profile);
    expect(targets.lbmKg).toBeCloseTo(44.034, 3);
    expect(targets.bmr).toBeCloseTo(1321.1344, 2);
    expect(targets.training).toEqual({ min: 2480, max: 2680 });
    expect(targets.rest).toEqual({ min: 2020, max: 2220 });
    expect(targets.proteinG).toBe(97);
    expect(targets.usingOverride).toBe(false);
  });

  it("rounds to the nearest ten for display", () => {
    expect(roundToTen(2478.96)).toBe(2480);
    expect(roundToTen(2016.56)).toBe(2020);
    expect(roundToTen(2674.9)).toBe(2670);
    expect(roundToTen(2675)).toBe(2680);
  });

  it("uses a calorie override for both day types", () => {
    const targets = calculateEnergyTargets({ ...profile, calorieOverride: 2555 });
    expect(targets.training).toEqual({ min: 2560, max: 2560 });
    expect(targets.rest).toEqual({ min: 2560, max: 2560 });
    expect(targets.usingOverride).toBe(true);
    expect(targets.proteinG).toBe(97);
  });

  it("ignores an absent override", () => {
    const targets = calculateEnergyTargets({ ...profile, calorieOverride: null });
    expect(targets.training).toEqual({ min: 2480, max: 2680 });
    expect(targets.usingOverride).toBe(false);
  });

  it("rejects impossible profile inputs", () => {
    expect(() => calculateEnergyTargets({ ...profile, weightKg: 0 })).toThrow(RangeError);
    expect(() => calculateEnergyTargets({ ...profile, bodyFatPct: 100 })).toThrow(RangeError);
    expect(() => calculateEnergyTargets({ ...profile, bodyFatPct: -1 })).toThrow(RangeError);
    expect(() =>
      calculateEnergyTargets({ ...profile, surplusMin: 500, surplusMax: 200 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateEnergyTargets({ ...profile, calorieOverride: -100 }),
    ).toThrow(RangeError);
  });
});
