import { parseLocalDate } from "@/lib/dates";

export type HrFormula = "men" | "women";

export type HeartRateZone = {
  id: "long-easy" | "medium" | "intense";
  day: 1 | 5 | 6;
  label: string;
  percentMin: number;
  percentMax: number;
  minBpm: number;
  maxBpm: number;
};

const ZONE_SPECS = [
  {
    id: "long-easy",
    day: 1,
    label: "Long, easy cardio",
    percentMin: 60,
    percentMax: 70,
  },
  {
    id: "medium",
    day: 5,
    label: "Medium cardio",
    percentMin: 75,
    percentMax: 85,
  },
  {
    id: "intense",
    day: 6,
    label: "Short, intense cardio",
    percentMin: 90,
    percentMax: 95,
  },
] as const;

export function maxHeartRate(age: number, formula: HrFormula): number {
  if (!Number.isFinite(age) || age < 0) {
    throw new RangeError("age must be a non-negative number");
  }
  return formula === "women" ? 206 - 0.88 * age : 208 - 0.7 * age;
}

export function heartRateZones(age: number, formula: HrFormula): HeartRateZone[] {
  const max = maxHeartRate(age, formula);
  return ZONE_SPECS.map((zone) => ({
    ...zone,
    minBpm: Math.round((max * zone.percentMin) / 100),
    maxBpm: Math.round((max * zone.percentMax) / 100),
  }));
}

export function ageOn(birthDate: string, onDate: string): number {
  const birth = parseLocalDate(birthDate);
  const on = parseLocalDate(onDate);
  if (on.year < birth.year || (on.year === birth.year && (on.month < birth.month || (on.month === birth.month && on.day < birth.day)))) {
    throw new RangeError("onDate must not be before birthDate");
  }
  let age = on.year - birth.year;
  if (on.month < birth.month || (on.month === birth.month && on.day < birth.day)) {
    age -= 1;
  }
  return age;
}
