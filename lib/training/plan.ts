export type PlanDayNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type LiftingDayNumber = 2 | 4 | 7;
export type CardioDayNumber = 1 | 5 | 6;

export type SessionCategory = "cardio" | "lift" | "rest";

export type PlanDaySpec = {
  planDay: PlanDayNumber;
  kind:
    | "cardio-long"
    | "lift-legs"
    | "rest"
    | "lift-torso"
    | "cardio-medium"
    | "cardio-intense"
    | "lift-shoulders-arms";
  label: string;
  shortLabel: string;
  category: SessionCategory;
  mobility: boolean;
  isRest: boolean;
  description: string;
};

export const PLAN_DAYS: ReadonlyArray<PlanDaySpec> = [
  {
    planDay: 1,
    kind: "cardio-long",
    label: "Long, easy cardio",
    shortLabel: "Long cardio",
    category: "cardio",
    mobility: true,
    isRest: false,
    description:
      "45–75 min continuous at talk-test pace, nose breathing (15–25 min in weeks 1–3).",
  },
  {
    planDay: 2,
    kind: "lift-legs",
    label: "Lift: legs",
    shortLabel: "Legs",
    category: "lift",
    mobility: false,
    isRest: false,
    description: "Quads, hamstrings, calves and soleus. Never skip leg day.",
  },
  {
    planDay: 3,
    kind: "rest",
    label: "Rest, walk only",
    shortLabel: "Rest",
    category: "rest",
    mobility: true,
    isRest: true,
    description:
      "No resistance training or intense cardio. Aim for 7,000–10,000 steps and ~10 min mobility.",
  },
  {
    planDay: 4,
    kind: "lift-torso",
    label: "Lift: torso",
    shortLabel: "Torso",
    category: "lift",
    mobility: false,
    isRest: false,
    description: "Chest, back, lats, abs/core, plus optional neck work.",
  },
  {
    planDay: 5,
    kind: "cardio-medium",
    label: "Medium cardio",
    shortLabel: "Med cardio",
    category: "cardio",
    mobility: false,
    isRest: false,
    description: "5 min warm-up + 25–30 min moderately hard steady run.",
  },
  {
    planDay: 6,
    kind: "cardio-intense",
    label: "Short, intense cardio",
    shortLabel: "Intense cardio",
    category: "cardio",
    mobility: true,
    isRest: false,
    description: "5–10 min warm-up + 30/60 intervals, Cooper test, mile test, or Norwegian 4×4.",
  },
  {
    planDay: 7,
    kind: "lift-shoulders-arms",
    label: "Lift: shoulders and arms",
    shortLabel: "Shoulders & arms",
    category: "lift",
    mobility: false,
    isRest: false,
    description: "Shoulders, rear delts (must do), biceps, triceps, abs/core, plus optional forearms.",
  },
] as const;

export function getPlanDay(planDay: number): PlanDaySpec {
  const found = PLAN_DAYS.find((d) => d.planDay === planDay);
  if (!found) {
    throw new RangeError(`Invalid planDay: ${planDay}`);
  }
  return found;
}

export type ExerciseType = "compound" | "isolation" | "core" | "optional";

export type ExerciseVariation = {
  label: string;
  requiresGym: boolean;
  defaultWeightKg?: number;
};

export type ExerciseDefinition = {
  id: string;
  planDay: LiftingDayNumber;
  muscle: string;
  progressionSummary: string;
  variations: ReadonlyArray<ExerciseVariation>;
  type: ExerciseType;
  targetSetsMin: number;
  targetSetsMax: number;
  setsLabel: string;
  optional: boolean;
  mustDo: boolean;
};

export const TRAINING_EXERCISES: ReadonlyArray<ExerciseDefinition> = [
  // Day 2: Legs (6 rows)
  {
    id: "quad-squat",
    planDay: 2,
    muscle: "Quads",
    progressionSummary:
      "Goblet squat (5 kg) → Bulgarian split squat (5 kg each hand) → gym barbell or hack squat",
    variations: [
      { label: "Goblet squat (5 kg)", requiresGym: false, defaultWeightKg: 5 },
      {
        label: "Bulgarian split squat (5 kg each hand)",
        requiresGym: false,
        defaultWeightKg: 10,
      },
      { label: "Barbell or hack squat", requiresGym: true },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "quad-extension",
    planDay: 2,
    muscle: "Quads",
    progressionSummary: "Sissy squat (bodyweight, hold support) → gym leg extension",
    variations: [
      { label: "Sissy squat (bodyweight, hold support)", requiresGym: false },
      { label: "Leg extension", requiresGym: true },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "ham-rdl",
    planDay: 2,
    muscle: "Hamstrings",
    progressionSummary: "Dumbbell Romanian deadlift → single-leg RDL",
    variations: [
      { label: "Dumbbell Romanian deadlift", requiresGym: false, defaultWeightKg: 10 },
      { label: "Single-leg RDL", requiresGym: false, defaultWeightKg: 5 },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "ham-curl",
    planDay: 2,
    muscle: "Hamstrings",
    progressionSummary: "Towel or slider leg curl (floor) → gym lying leg curl",
    variations: [
      { label: "Towel or slider leg curl (floor)", requiresGym: false },
      { label: "Lying leg curl", requiresGym: true },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "calf-standing",
    planDay: 2,
    muscle: "Calves",
    progressionSummary: "Single-leg standing calf raise on a step, holding 5 kg",
    variations: [
      {
        label: "Single-leg standing calf raise on a step, holding 5 kg",
        requiresGym: false,
        defaultWeightKg: 5,
      },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "calf-seated",
    planDay: 2,
    muscle: "Soleus",
    progressionSummary: "Seated calf raise, dumbbells on knees",
    variations: [
      {
        label: "Seated calf raise, dumbbells on knees",
        requiresGym: false,
        defaultWeightKg: 10,
      },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },

  // Day 4: Torso (7 rows)
  {
    id: "chest-press",
    planDay: 4,
    muscle: "Chest",
    progressionSummary: "Push-up → feet-elevated push-up → gym dumbbell bench press",
    variations: [
      { label: "Push-up", requiresGym: false },
      { label: "Feet-elevated push-up", requiresGym: false },
      { label: "Dumbbell bench press", requiresGym: true },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "chest-fly",
    planDay: 4,
    muscle: "Chest",
    progressionSummary: "Floor dumbbell fly",
    variations: [{ label: "Floor dumbbell fly", requiresGym: false, defaultWeightKg: 5 }],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "back-row-inverted",
    planDay: 4,
    muscle: "Back",
    progressionSummary: "Inverted row under a sturdy table → gym pull-up or lat pulldown",
    variations: [
      { label: "Inverted row under a sturdy table", requiresGym: false },
      { label: "Pull-up or lat pulldown", requiresGym: true },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "back-row-db",
    planDay: 4,
    muscle: "Back",
    progressionSummary: "One-arm dumbbell row (high reps)",
    variations: [
      {
        label: "One-arm dumbbell row (high reps)",
        requiresGym: false,
        defaultWeightKg: 5,
      },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "lat-pullover",
    planDay: 4,
    muscle: "Lats",
    progressionSummary: "Dumbbell pullover, floor or bench",
    variations: [
      { label: "Dumbbell pullover, floor or bench", requiresGym: false, defaultWeightKg: 5 },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "abs-leg-raise",
    planDay: 4,
    muscle: "Abs/core",
    progressionSummary: "Lying leg raise → gym hanging knee raise → L-sit → hanging pike",
    variations: [
      { label: "Lying leg raise", requiresGym: false },
      { label: "Hanging knee raise", requiresGym: true },
      { label: "L-sit", requiresGym: true },
      { label: "Hanging pike", requiresGym: true },
    ],
    type: "core",
    targetSetsMin: 2,
    targetSetsMax: 3,
    setsLabel: "2–3",
    optional: false,
    mustDo: false,
  },
  {
    id: "neck",
    planDay: 4,
    muscle: "Neck",
    progressionSummary: "Bodyweight neck flexion and extension",
    variations: [
      { label: "Bodyweight neck flexion and extension", requiresGym: false },
    ],
    type: "optional",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: true,
    mustDo: false,
  },

  // Day 7: Shoulders and arms (9 rows)
  {
    id: "shoulder-press",
    planDay: 7,
    muscle: "Shoulders",
    progressionSummary: "Dumbbell overhead press → pike push-up",
    variations: [
      { label: "Dumbbell overhead press", requiresGym: false, defaultWeightKg: 5 },
      { label: "Pike push-up", requiresGym: false },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "lateral-raise",
    planDay: 7,
    muscle: "Shoulders",
    progressionSummary: "Dumbbell lateral raise (12–15+ reps)",
    variations: [
      { label: "Dumbbell lateral raise", requiresGym: false, defaultWeightKg: 5 },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "rear-delt",
    planDay: 7,
    muscle: "Rear delts",
    progressionSummary: "Bent-over dumbbell rear-delt fly → face pull with band or gym cable",
    variations: [
      { label: "Bent-over dumbbell rear-delt fly", requiresGym: false, defaultWeightKg: 5 },
      { label: "Face pull with band or cable", requiresGym: true },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: true,
  },
  {
    id: "biceps-row",
    planDay: 7,
    muscle: "Biceps",
    progressionSummary: "Underhand inverted row → gym chin-up",
    variations: [
      { label: "Underhand inverted row", requiresGym: false },
      { label: "Chin-up", requiresGym: true },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "biceps-curl",
    planDay: 7,
    muscle: "Biceps",
    progressionSummary: "Dumbbell curl or hammer curl",
    variations: [
      { label: "Dumbbell curl or hammer curl", requiresGym: false, defaultWeightKg: 5 },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "triceps-dip",
    planDay: 7,
    muscle: "Triceps",
    progressionSummary: "Bench or chair dip → close-grip push-up",
    variations: [
      { label: "Bench or chair dip", requiresGym: false },
      { label: "Close-grip push-up", requiresGym: false },
    ],
    type: "compound",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "triceps-extension",
    planDay: 7,
    muscle: "Triceps",
    progressionSummary: "Overhead dumbbell triceps extension",
    variations: [
      {
        label: "Overhead dumbbell triceps extension",
        requiresGym: false,
        defaultWeightKg: 5,
      },
    ],
    type: "isolation",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "abs-leg-raise",
    planDay: 7,
    muscle: "Abs/core",
    progressionSummary: "Lying leg raise → gym hanging knee raise → L-sit → hanging pike",
    variations: [
      { label: "Lying leg raise", requiresGym: false },
      { label: "Hanging knee raise", requiresGym: true },
      { label: "L-sit", requiresGym: true },
      { label: "Hanging pike", requiresGym: true },
    ],
    type: "core",
    targetSetsMin: 2,
    targetSetsMax: 2,
    setsLabel: "2",
    optional: false,
    mustDo: false,
  },
  {
    id: "forearms",
    planDay: 7,
    muscle: "Forearms",
    progressionSummary: "Wrist curl + reverse wrist curl, 12–30 reps",
    variations: [
      {
        label: "Wrist curl + reverse wrist curl",
        requiresGym: false,
        defaultWeightKg: 5,
      },
    ],
    type: "isolation",
    targetSetsMin: 3,
    targetSetsMax: 4,
    setsLabel: "3–4 total",
    optional: true,
    mustDo: false,
  },
] as const;

export function exercisesForDay(planDay: number): ExerciseDefinition[] {
  return TRAINING_EXERCISES.filter((e) => e.planDay === planDay);
}

export function getExerciseById(
  exerciseId: string,
  planDay?: number,
): ExerciseDefinition | undefined {
  if (planDay !== undefined) {
    const exact = TRAINING_EXERCISES.find(
      (e) => e.id === exerciseId && e.planDay === planDay,
    );
    if (exact) return exact;
  }
  return TRAINING_EXERCISES.find((e) => e.id === exerciseId);
}

export const DAY_WARMUP_CIRCUIT = {
  title: "5 min whole-body warm-up",
  note: "Repeat until 5 min (or a light sweat), then do 1–2 easy sets of 4–10 reps per exercise. Percentage warm-ups don't apply to 5 kg dumbbells.",
  durationSec: 300,
  items: [
    "25 air squats",
    "5 bodyweight lunges per leg",
    "1 min jog on the spot",
  ],
} as const;

export const SESSION_DURATION_TARGET_MIN = 60;
export const SESSION_DURATION_WARN_MIN = 80;

export type CardioOption = {
  id: "intervals-30-60" | "cooper-12m" | "mile-test" | "norwegian-4x4";
  code: "A" | "B" | "C" | "D";
  label: string;
  defaultActivity: string;
  description: string;
  workSec?: number;
  restSec?: number;
  defaultRounds?: number;
  minRounds?: number;
  maxRounds?: number;
  defaultMinutes: number;
};

export type CardioDaySpec = {
  planDay: CardioDayNumber;
  label: string;
  percentMin: number;
  percentMax: number;
  minutesMin: number;
  minutesMax: number;
  breakInNote: string;
  summary: string;
  homeOptions: string;
  options: ReadonlyArray<CardioOption>;
};

export const CARDIO_DAYS: Record<CardioDayNumber, CardioDaySpec> = {
  1: {
    planDay: 1,
    label: "Long, easy cardio",
    percentMin: 60,
    percentMax: 70,
    minutesMin: 45,
    minutesMax: 75,
    breakInNote:
      "Break-in (weeks 1–3): start at 15–25 min and add a few minutes a week toward 45–75.",
    summary:
      "45–75 min continuous, nose breathing, able to hold a conversation. Aim near the top of your zone.",
    homeOptions: "Jog, brisk walk, or hike outdoors",
    options: [],
  },
  5: {
    planDay: 5,
    label: "Medium cardio",
    percentMin: 75,
    percentMax: 85,
    minutesMin: 25,
    minutesMax: 30,
    breakInNote: "Break-in (weeks 1–3): use the low end of the time range (25 min).",
    summary: "5 min warm-up, then 25–30 min moderately hard steady effort.",
    homeOptions: "Steady run outdoors",
    options: [],
  },
  6: {
    planDay: 6,
    label: "Short, intense cardio",
    percentMin: 90,
    percentMax: 95,
    minutesMin: 6,
    minutesMax: 17,
    breakInNote: "Break-in (weeks 1–3): use the low end of rounds/time (e.g. 6 rounds).",
    summary: "5–10 min warm-up, then one high-intensity option below.",
    homeOptions: "Sprints on a road, track, or ground; gym air bike if available",
    options: [
      {
        id: "intervals-30-60",
        code: "A",
        label: "30/60 intervals (default)",
        defaultActivity: "30/60 sprint intervals",
        description: "6–12 rounds of 30 s all-out, 60 s easy.",
        workSec: 30,
        restSec: 60,
        defaultRounds: 6,
        minRounds: 6,
        maxRounds: 12,
        defaultMinutes: 20,
      },
      {
        id: "cooper-12m",
        code: "B",
        label: "Cooper test",
        defaultActivity: "Cooper 12-min test",
        description: "Cover as much distance as you can in 12 min steady hard effort.",
        defaultMinutes: 12,
      },
      {
        id: "mile-test",
        code: "C",
        label: "Best-effort mile",
        defaultActivity: "Best-effort mile test",
        description: "About every 2 months: laps 1–3 at 85%, lap 4 at 95%.",
        defaultMinutes: 10,
      },
      {
        id: "norwegian-4x4",
        code: "D",
        label: "Norwegian 4×4",
        defaultActivity: "Norwegian 4×4 intervals",
        description: "4 min hard, 4 min easy, 4 rounds.",
        workSec: 240,
        restSec: 240,
        defaultRounds: 4,
        minRounds: 4,
        maxRounds: 4,
        defaultMinutes: 32,
      },
    ],
  },
};

export type MobilityMovement = {
  id: string;
  name: string;
  dose: string;
};

export const MOBILITY_MOVEMENTS: ReadonlyArray<MobilityMovement> = [
  {
    id: "sumo-squat-reach",
    name: "Deep sumo squat with twist and reach",
    dose: "3 per side, hold 3–10 s",
  },
  {
    id: "hip-flexor",
    name: "Hip-flexor stretch, standing or kneeling",
    dose: "3–4 per side, 10–30 s",
  },
  {
    id: "reverse-tabletop",
    name: "Reverse tabletop: fingers out → fingers back → straight-leg slide",
    dose: "Work toward a 10 s hold",
  },
  {
    id: "founder",
    name: "Founder pose",
    dose: "1–2 reps, about 5 s",
  },
] as const;

export const STEP_TARGETS = {
  good: 7000,
  better: 10000,
} as const;

export function classifySteps(steps: number | null | undefined): {
  label: string;
  met: boolean;
} {
  if (steps == null || !Number.isFinite(steps)) {
    return { label: "No steps logged", met: false };
  }
  if (steps >= STEP_TARGETS.better) {
    return { label: "10,000+ target met", met: true };
  }
  if (steps >= STEP_TARGETS.good) {
    return { label: "7,000+ good", met: true };
  }
  return { label: "Under 7,000", met: false };
}
