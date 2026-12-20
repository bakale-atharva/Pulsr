import { describe, expect, it } from "vitest";
import { ageOn, heartRateZones, maxHeartRate } from "./heart-rate";

describe("heart rate", () => {
  it("computes max heart rate by formula", () => {
    expect(maxHeartRate(18, "men")).toBeCloseTo(195.4, 5);
    expect(maxHeartRate(19, "men")).toBeCloseTo(194.7, 5);
    expect(maxHeartRate(30, "women")).toBeCloseTo(179.6, 5);
  });

  it("matches the zones at age 18", () => {
    const zones = heartRateZones(18, "men");
    expect(zones.map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [117, 137],
      [147, 166],
      [176, 186],
    ]);
    expect(zones.map((z) => z.day)).toEqual([1, 5, 6]);
    expect(zones.map((z) => [z.percentMin, z.percentMax])).toEqual([
      [60, 70],
      [75, 85],
      [90, 95],
    ]);
  });

  it("matches the zones at age 19", () => {
    const zones = heartRateZones(19, "men");
    expect(zones.map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [117, 136],
      [146, 165],
      [175, 185],
    ]);
  });

  it("computes zones for women", () => {
    const zones = heartRateZones(30, "women");
    expect(zones.map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [108, 126],
      [135, 153],
      [162, 171],
    ]);
  });

  it("changes age on the birthday", () => {
    expect(ageOn("2008-01-13", "2026-01-12")).toBe(17);
    expect(ageOn("2008-01-13", "2026-01-13")).toBe(18);
    expect(ageOn("2008-01-13", "2026-12-20")).toBe(18);
    expect(ageOn("2008-01-13", "2027-01-13")).toBe(19);
  });

  it("rejects invalid inputs", () => {
    expect(() => maxHeartRate(-1, "men")).toThrow(RangeError);
    expect(() => maxHeartRate(Number.NaN, "men")).toThrow(RangeError);
    expect(() => ageOn("2026-02-30", "2026-12-20")).toThrow(RangeError);
    expect(() => ageOn("2026-12-20", "2020-01-01")).toThrow(RangeError);
  });
});
