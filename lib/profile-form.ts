import { isLocalDate, type LocalDate } from "@/lib/dates";
import {
  calculateEnergyTargets,
  type EnergyTargets,
} from "@/lib/health/energy";
import {
  ageOn,
  heartRateZones,
  type HeartRateZone,
  type HrFormula,
} from "@/lib/health/heart-rate";

export type ProfileFormValues = {
  birthDate: string;
  hrFormula: HrFormula;
  weightKg: string;
  bodyFatPct: string;
  planStartDate: string;
  glassMl: string;
  waterGoal: string;
  waterMax: string;
  surplusMin: string;
  surplusMax: string;
  calorieOverride: string;
  timeZone: string;
};

export type ProfileField = keyof ProfileFormValues;
export type ProfileFieldErrors = Partial<Record<ProfileField, string>>;

export type ProfileInput = {
  birthDate: string;
  hrFormula: HrFormula;
  weightKg: number;
  bodyFatPct: number;
  planStartDate: string;
  glassMl: number;
  waterGoal: number;
  waterMax: number;
  surplusMin: number;
  surplusMax: number;
  calorieOverride?: number;
  timeZone: string;
};

export type ProfilePreview = {
  age: number | null;
  energy: EnergyTargets | null;
  zones: HeartRateZone[] | null;
};

export function isValidTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function defaultProfileForm(
  today: LocalDate,
  timeZone: string,
): ProfileFormValues {
  return {
    birthDate: "",
    hrFormula: "men",
    weightKg: "",
    bodyFatPct: "",
    planStartDate: today,
    glassMl: "250",
    waterGoal: "8",
    waterMax: "10",
    surplusMin: "200",
    surplusMax: "400",
    calorieOverride: "",
    timeZone,
  };
}

export function profileFormFromDoc(profile: ProfileInput): ProfileFormValues {
  return {
    birthDate: profile.birthDate,
    hrFormula: profile.hrFormula,
    weightKg: String(profile.weightKg),
    bodyFatPct: String(profile.bodyFatPct),
    planStartDate: profile.planStartDate,
    glassMl: String(profile.glassMl),
    waterGoal: String(profile.waterGoal),
    waterMax: String(profile.waterMax),
    surplusMin: String(profile.surplusMin),
    surplusMax: String(profile.surplusMax),
    calorieOverride:
      profile.calorieOverride === undefined
        ? ""
        : String(profile.calorieOverride),
    timeZone: profile.timeZone,
  };
}

function parseNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseProfileForm(
  values: ProfileFormValues,
  today: LocalDate,
): { ok: true; profile: ProfileInput } | { ok: false; errors: ProfileFieldErrors } {
  const errors: ProfileFieldErrors = {};

  const birthDate = values.birthDate.trim();
  if (!birthDate) {
    errors.birthDate = "Enter your birth date.";
  } else if (!isLocalDate(birthDate)) {
    errors.birthDate = "Use a valid date (YYYY-MM-DD).";
  } else if (birthDate > today) {
    errors.birthDate = "Birth date can't be in the future.";
  }

  if (values.hrFormula !== "men" && values.hrFormula !== "women") {
    errors.hrFormula = "Choose a heart-rate formula.";
  }

  const weightKg = parseNumber(values.weightKg);
  if (weightKg === null) {
    errors.weightKg = "Enter weight in kg.";
  } else if (weightKg <= 0) {
    errors.weightKg = "Weight must be greater than 0.";
  }

  const bodyFatPct = parseNumber(values.bodyFatPct);
  if (bodyFatPct === null) {
    errors.bodyFatPct = "Enter body fat percentage.";
  } else if (bodyFatPct < 0 || bodyFatPct >= 100) {
    errors.bodyFatPct = "Body fat must be between 0 and 100.";
  }

  const planStartDate = values.planStartDate.trim();
  if (!planStartDate) {
    errors.planStartDate = "Enter a plan start date.";
  } else if (!isLocalDate(planStartDate)) {
    errors.planStartDate = "Use a valid date (YYYY-MM-DD).";
  }

  const glassMl = parseNumber(values.glassMl);
  if (glassMl === null) {
    errors.glassMl = "Enter glass size in ml.";
  } else if (glassMl <= 0) {
    errors.glassMl = "Glass size must be greater than 0.";
  }

  const waterGoal = parseNumber(values.waterGoal);
  if (waterGoal === null) {
    errors.waterGoal = "Enter a daily glass goal.";
  } else if (waterGoal <= 0) {
    errors.waterGoal = "Water goal must be greater than 0.";
  }

  const waterMax = parseNumber(values.waterMax);
  if (waterMax === null) {
    errors.waterMax = "Enter a daily glass limit.";
  } else if (waterMax <= 0) {
    errors.waterMax = "Water limit must be greater than 0.";
  } else if (waterGoal !== null && waterMax < waterGoal) {
    errors.waterMax = "Water limit must be at least the goal.";
  }

  const surplusMin = parseNumber(values.surplusMin);
  if (surplusMin === null) {
    errors.surplusMin = "Enter a minimum surplus.";
  }

  const surplusMax = parseNumber(values.surplusMax);
  if (surplusMax === null) {
    errors.surplusMax = "Enter a maximum surplus.";
  } else if (surplusMin !== null && surplusMax < surplusMin) {
    errors.surplusMax = "Maximum surplus must be at least the minimum.";
  }

  const overrideRaw = values.calorieOverride.trim();
  let calorieOverride: number | undefined;
  if (overrideRaw !== "") {
    const parsedOverride = parseNumber(overrideRaw);
    if (parsedOverride === null || parsedOverride <= 0) {
      errors.calorieOverride = "Calorie override must be greater than 0.";
    } else {
      calorieOverride = parsedOverride;
    }
  }

  const timeZone = values.timeZone.trim();
  if (!timeZone) {
    errors.timeZone = "Enter your timezone.";
  } else if (!isValidTimeZone(timeZone)) {
    errors.timeZone = "Enter a valid IANA timezone.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    profile: {
      birthDate,
      hrFormula: values.hrFormula,
      weightKg: weightKg as number,
      bodyFatPct: bodyFatPct as number,
      planStartDate,
      glassMl: glassMl as number,
      waterGoal: waterGoal as number,
      waterMax: waterMax as number,
      surplusMin: surplusMin as number,
      surplusMax: surplusMax as number,
      ...(calorieOverride === undefined ? {} : { calorieOverride }),
      timeZone,
    },
  };
}

export function buildProfilePreview(
  values: ProfileFormValues,
  today: LocalDate,
): ProfilePreview {
  const weightKg = parseNumber(values.weightKg);
  const bodyFatPct = parseNumber(values.bodyFatPct);
  const surplusMin = parseNumber(values.surplusMin);
  const surplusMax = parseNumber(values.surplusMax);
  const overrideRaw = values.calorieOverride.trim();
  let override: number | undefined;
  let overrideInvalid = false;
  if (overrideRaw !== "") {
    const parsedOverride = parseNumber(overrideRaw);
    if (parsedOverride === null || parsedOverride <= 0) {
      overrideInvalid = true;
    } else {
      override = parsedOverride;
    }
  }

  let energy: EnergyTargets | null = null;
  if (
    weightKg !== null &&
    weightKg > 0 &&
    bodyFatPct !== null &&
    bodyFatPct >= 0 &&
    bodyFatPct < 100 &&
    surplusMin !== null &&
    surplusMax !== null &&
    surplusMin <= surplusMax &&
    !overrideInvalid
  ) {
    try {
      energy = calculateEnergyTargets({
        weightKg,
        bodyFatPct,
        surplusMin,
        surplusMax,
        ...(override === undefined ? {} : { calorieOverride: override }),
      });
    } catch {
      energy = null;
    }
  }

  const birthDate = values.birthDate.trim();
  let age: number | null = null;
  let zones: HeartRateZone[] | null = null;
  if (
    isLocalDate(birthDate) &&
    birthDate <= today &&
    (values.hrFormula === "men" || values.hrFormula === "women")
  ) {
    try {
      age = ageOn(birthDate, today);
      zones = heartRateZones(age, values.hrFormula);
    } catch {
      age = null;
      zones = null;
    }
  }

  return { age, energy, zones };
}
