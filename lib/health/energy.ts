export type EnergyTargetRange = {
  min: number;
  max: number;
};

export type EnergyProfileInput = {
  weightKg: number;
  bodyFatPct: number;
  surplusMin: number;
  surplusMax: number;
  calorieOverride?: number | null;
};

export type EnergyTargets = {
  lbmKg: number;
  lbmLb: number;
  bmr: number;
  proteinG: number;
  training: EnergyTargetRange;
  rest: EnergyTargetRange;
  usingOverride: boolean;
};

const KG_TO_LB = 2.2046226218487757;
const TRAINING_FACTOR = 1.725;
const REST_FACTOR = 1.375;

export function roundToTen(value: number): number {
  return Math.round(value / 10) * 10;
}

export function calculateEnergyTargets(input: EnergyProfileInput): EnergyTargets {
  const { weightKg, bodyFatPct, surplusMin, surplusMax, calorieOverride } = input;

  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    throw new RangeError("weightKg must be a positive number");
  }
  if (!Number.isFinite(bodyFatPct) || bodyFatPct < 0 || bodyFatPct >= 100) {
    throw new RangeError("bodyFatPct must be between 0 and 100");
  }
  if (!Number.isFinite(surplusMin) || !Number.isFinite(surplusMax) || surplusMin > surplusMax) {
    throw new RangeError("surplusMin must not exceed surplusMax");
  }
  if (calorieOverride != null && (!Number.isFinite(calorieOverride) || calorieOverride <= 0)) {
    throw new RangeError("calorieOverride must be a positive number");
  }

  const lbmKg = weightKg * (1 - bodyFatPct / 100);
  const lbmLb = lbmKg * KG_TO_LB;
  const bmr = 370 + 21.6 * lbmKg;
  const proteinG = Math.round(lbmLb);

  if (calorieOverride != null) {
    const target = roundToTen(calorieOverride);
    return {
      lbmKg,
      lbmLb,
      bmr,
      proteinG,
      training: { min: target, max: target },
      rest: { min: target, max: target },
      usingOverride: true,
    };
  }

  const trainingBase = bmr * TRAINING_FACTOR;
  const restBase = bmr * REST_FACTOR;

  return {
    lbmKg,
    lbmLb,
    bmr,
    proteinG,
    training: {
      min: roundToTen(trainingBase + surplusMin),
      max: roundToTen(trainingBase + surplusMax),
    },
    rest: {
      min: roundToTen(restBase + surplusMin),
      max: roundToTen(restBase + surplusMax),
    },
    usingOverride: false,
  };
}
