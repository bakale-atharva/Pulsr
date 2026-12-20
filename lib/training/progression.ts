import type { ExerciseDefinition, ExerciseType } from "./plan";

export type LoggedSetInput = {
  variation: string;
  weightKg?: number;
  reps: number;
  warmup: boolean;
  painful: boolean;
};

export type HistoricalExerciseSession = {
  date: string;
  sets: LoggedSetInput[];
};

export type ProgressionSuggestionCode =
  | "joint-pain"
  | "next-variation"
  | "next-variation-gym"
  | "more-reps"
  | "increase-weight"
  | "cut-set"
  | "take-week-off";

export type ProgressionSuggestion = {
  code: ProgressionSuggestionCode;
  severity: "info" | "warn";
  message: string;
  nextVariation?: string;
  homeAlternative?: string;
};

export type ExerciseTargetSnapshot = {
  date: string;
  variation: string;
  weightKg?: number;
  reps: number[];
  summary: string;
};

export type ProgressionEvaluation = {
  lastTarget: ExerciseTargetSnapshot | null;
  repCeiling: number;
  suggestions: ProgressionSuggestion[];
};

export function repCeilingForType(type: ExerciseType): number {
  return type === "compound" ? 12 : 15;
}

export function repTargetGuidance(
  type: ExerciseType,
  phase: 1 | 2,
): { min: number; max: number; toFailure: boolean; label: string } {
  if (phase === 1) {
    return {
      min: 10,
      max: 12,
      toFailure: false,
      label: "Break-in: 10–12 reps, ~5 reps in reserve (not to failure)",
    };
  }
  if (type === "compound") {
    return {
      min: 5,
      max: 12,
      toFailure: true,
      label: "5–12 reps to failure (up to 30 when 5 kg is light)",
    };
  }
  return {
    min: 8,
    max: 15,
    toFailure: true,
    label: "8–15 reps to failure (up to 30 when 5 kg is light)",
  };
}

export function restRangeForType(
  type: ExerciseType,
  isWarmup: boolean,
): { minSec: number; maxSec: number; defaultSec: number; label: string; presets: number[] } {
  if (isWarmup) {
    return {
      minSec: 60,
      maxSec: 120,
      defaultSec: 90,
      label: "1–2 min",
      presets: [60, 90, 120],
    };
  }
  if (type === "compound") {
    return {
      minSec: 180,
      maxSec: 300,
      defaultSec: 240,
      label: "3–5 min",
      presets: [180, 240, 300],
    };
  }
  return {
    minSec: 90,
    maxSec: 180,
    defaultSec: 120,
    label: "90 s–3 min",
    presets: [90, 120, 180],
  };
}

function variationIndex(exercise: ExerciseDefinition, variation: string): number {
  return exercise.variations.findIndex((v) => v.label === variation);
}

function summarizeSessionWork(
  exercise: ExerciseDefinition,
  sets: LoggedSetInput[],
): {
  variationIdx: number;
  maxWeight: number;
  totalReps: number;
  repsList: number[];
  variation: string;
  weightKg?: number;
} | null {
  const workSets = sets.filter((s) => !s.warmup);
  if (workSets.length === 0) return null;

  const latest = workSets[workSets.length - 1];
  let maxWeight = 0;
  let totalReps = 0;
  const repsList: number[] = [];

  for (const s of workSets) {
    totalReps += s.reps;
    repsList.push(s.reps);
    if (s.weightKg !== undefined && s.weightKg > maxWeight) {
      maxWeight = s.weightKg;
    }
  }

  return {
    variationIdx: variationIndex(exercise, latest.variation),
    maxWeight,
    totalReps,
    repsList,
    variation: latest.variation,
    weightKg: latest.weightKg,
  };
}

function progressedOver(
  older: NonNullable<ReturnType<typeof summarizeSessionWork>>,
  newer: NonNullable<ReturnType<typeof summarizeSessionWork>>,
): boolean {
  if (newer.variationIdx > older.variationIdx) return true;
  if (newer.variationIdx < older.variationIdx) return false;
  if (newer.maxWeight > older.maxWeight) return true;
  if (newer.maxWeight < older.maxWeight) return false;
  return newer.totalReps > older.totalReps;
}

export function evaluateExerciseProgression(params: {
  exercise: ExerciseDefinition;
  phase: 1 | 2;
  todayLogs: LoggedSetInput[];
  previousSessions: HistoricalExerciseSession[];
}): ProgressionEvaluation {
  const { exercise, phase, todayLogs, previousSessions } = params;
  const repCeiling = repCeilingForType(exercise.type);
  const suggestions: ProgressionSuggestion[] = [];

  const sortedPrev = [...previousSessions].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  // Latest previous session with work sets -> target to beat.
  let lastTarget: ExerciseTargetSnapshot | null = null;
  for (let i = sortedPrev.length - 1; i >= 0; i -= 1) {
    const prev = sortedPrev[i];
    const summary = summarizeSessionWork(exercise, prev.sets);
    if (summary) {
      const weightPart =
        summary.weightKg !== undefined ? ` · ${summary.weightKg} kg` : "";
      lastTarget = {
        date: prev.date,
        variation: summary.variation,
        weightKg: summary.weightKg,
        reps: summary.repsList,
        summary: `${summary.variation}${weightPart} · ${summary.repsList.join("/")} reps`,
      };
      break;
    }
  }

  // 1. Joint pain check takes immediate priority.
  if (todayLogs.some((s) => s.painful)) {
    suggestions.push({
      code: "joint-pain",
      severity: "warn",
      message:
        "Joint pain marked: stop this exercise today and swap to a pain-free variation.",
    });
    return { lastTarget, repCeiling, suggestions };
  }

  // 2. Check ceiling / variation / weight progression on today's work sets (or latest session).
  const todayWork = todayLogs.filter((s) => !s.warmup);
  const evalSets =
    todayWork.length >= 2
      ? todayWork
      : sortedPrev.length > 0
        ? sortedPrev[sortedPrev.length - 1].sets.filter((s) => !s.warmup)
        : [];

  if (evalSets.length >= 2) {
    const pair = evalSets.slice(0, 2);
    const activeVariation = pair[pair.length - 1].variation;
    const varIdx = variationIndex(exercise, activeVariation);
    const bothAtOrAboveCeiling = pair.every((s) => s.reps >= repCeiling);

    if (bothAtOrAboveCeiling) {
      if (varIdx >= 0 && varIdx + 1 < exercise.variations.length) {
        const nextVar = exercise.variations[varIdx + 1];
        if (nextVar.requiresGym) {
          suggestions.push({
            code: "next-variation-gym",
            severity: "info",
            message: `Both sets hit ${repCeiling}+ reps: ready for ${nextVar.label} (gym/extra kit), or stay at home up to 30 reps.`,
            nextVariation: nextVar.label,
            homeAlternative: "Stay at home and push up to 30 reps with strict form.",
          });
        } else {
          suggestions.push({
            code: "next-variation",
            severity: "info",
            message: `Both sets hit ${repCeiling}+ reps: try progressing to ${nextVar.label}.`,
            nextVariation: nextVar.label,
          });
        }
      } else if (pair.some((s) => s.reps < 30)) {
        suggestions.push({
          code: "more-reps",
          severity: "info",
          message: `Rep ceiling (${repCeiling}) reached with no harder variation: push reps higher toward 30.`,
        });
      }

      const maxWeight = Math.max(...pair.map((s) => s.weightKg ?? 0));
      if (maxWeight > 0) {
        const minNext = Math.round(maxWeight * 1.05 * 2) / 2;
        const maxNext = Math.round(maxWeight * 1.1 * 2) / 2;
        const rangeText =
          minNext === maxNext ? `${minNext} kg` : `${minNext}–${maxNext} kg`;
        suggestions.push({
          code: "increase-weight",
          severity: "info",
          message: `If heavier weight is available, increase by +5–10% (about ${rangeText}).`,
        });
      }
    }
  }

  // 3. Stall detection in Phase 2 (no increase for 2 weeks -> cut a set; 3 weeks -> week off).
  if (phase === 2) {
    const timeline: Array<NonNullable<ReturnType<typeof summarizeSessionWork>>> = [];
    for (const prev of sortedPrev) {
      const s = summarizeSessionWork(exercise, prev.sets);
      if (s) timeline.push(s);
    }
    if (todayWork.length >= 2) {
      const s = summarizeSessionWork(exercise, todayWork);
      if (s) timeline.push(s);
    }

    if (timeline.length >= 3) {
      const n = timeline.length;
      const stall1 = !progressedOver(timeline[n - 3], timeline[n - 2]);
      const stall2 = !progressedOver(timeline[n - 2], timeline[n - 1]);
      if (stall1 && stall2) {
        const stall3 =
          n >= 4 && !progressedOver(timeline[n - 4], timeline[n - 3]);
        if (stall3) {
          suggestions.push({
            code: "take-week-off",
            severity: "warn",
            message:
              "Still no progress after cutting or waiting another week: take a full week off to recover.",
          });
        } else {
          suggestions.push({
            code: "cut-set",
            severity: "warn",
            message:
              "No increase in reps, weight, or variation for 2 weeks: cut one work set.",
          });
        }
      }
    }
  }

  return { lastTarget, repCeiling, suggestions };
}
