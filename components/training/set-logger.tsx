"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { AlertTriangle, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { StageGauge, type StageStatus } from "@/components/datamatics";
import { Button } from "@/components/ui/button";
import {
  RestTimer,
  type RestTrigger,
} from "@/components/training/rest-timer";
import { formatShortDate } from "@/lib/dates";
import {
  DAY_WARMUP_CIRCUIT,
  type ExerciseDefinition,
} from "@/lib/training/plan";
import {
  repTargetGuidance,
  restRangeForType,
  type ProgressionEvaluation,
} from "@/lib/training/progression";

export type ExerciseEntryWithProgression = {
  exercise: ExerciseDefinition;
  logs: Doc<"setLogs">[];
  progression: ProgressionEvaluation;
};

function exerciseStage(
  workCount: number,
  targetMin: number,
  painful: boolean,
): StageStatus {
  if (painful) return "canceled";
  if (workCount >= targetMin) return "completed";
  if (workCount > 0) return "started";
  return "unstarted";
}

function ExerciseCard({
  date,
  phase,
  item,
  autoStartRest,
  onTriggerRest,
}: {
  date: string;
  phase: 1 | 2;
  item: ExerciseEntryWithProgression;
  autoStartRest: boolean;
  onTriggerRest: (seconds: number, label: string) => void;
}) {
  const { exercise, logs, progression } = item;
  const logSet = useMutation(api.training.logSet);
  const removeSet = useMutation(api.training.removeSet);

  const defaultVariation =
    logs[logs.length - 1]?.variation ??
    progression.lastTarget?.variation ??
    exercise.variations[0].label;

  const matchedVar =
    exercise.variations.find((v) => v.label === defaultVariation) ??
    exercise.variations[0];

  const defaultWeight =
    logs[logs.length - 1]?.weightKg ??
    progression.lastTarget?.weightKg ??
    matchedVar.defaultWeightKg;

  const defaultReps =
    logs[logs.length - 1]?.reps ??
    progression.lastTarget?.reps[0] ??
    (phase === 1 ? 10 : exercise.type === "compound" ? 8 : 12);

  const [variation, setVariation] = useState(defaultVariation);
  const [weightInput, setWeightInput] = useState(
    defaultWeight !== undefined ? String(defaultWeight) : "",
  );
  const [repsInput, setRepsInput] = useState(String(defaultReps));
  const [warmup, setWarmup] = useState(false);
  const [toFailure, setToFailure] = useState(phase === 2);
  const [painful, setPainful] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workLogs = logs.filter((l) => !l.warmup);
  const anyPainful = logs.some((l) => l.painful);
  const stage = exerciseStage(workLogs.length, exercise.targetSetsMin, anyPainful);
  const repGuidance = repTargetGuidance(exercise.type, phase);
  const restSpec = restRangeForType(exercise.type, warmup);

  async function handleAddSet(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const reps = Number(repsInput);
    if (!Number.isFinite(reps) || reps <= 0 || reps > 200) {
      setError("Enter reps between 1 and 200");
      return;
    }

    const weightRaw = weightInput.trim();
    const weightKg = weightRaw === "" ? undefined : Number(weightRaw);
    if (
      weightKg !== undefined &&
      (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 500)
    ) {
      setError("Weight must be 0 kg or higher");
      return;
    }

    setSubmitting(true);
    try {
      await logSet({
        date,
        at: Date.now(),
        exerciseId: exercise.id,
        variation,
        ...(weightKg === undefined ? {} : { weightKg }),
        reps: Math.round(reps),
        warmup,
        toFailure: warmup ? false : toFailure,
        painful,
      });

      if (autoStartRest) {
        const rest = restRangeForType(exercise.type, warmup);
        onTriggerRest(
          rest.defaultSec,
          `${exercise.muscle} · ${warmup ? "Warm-up" : exercise.type} rest (${rest.label})`,
        );
      }

      if (warmup) {
        setWarmup(false);
        setToFailure(phase === 2);
      }
      setPainful(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log set");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="@container/set border border-rule">
      {/* Exercise header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-3 py-3 @xl/set:px-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="signal-label text-foreground">{exercise.muscle}</span>
            <span className="data text-[11px] text-muted-foreground uppercase">
              · {exercise.type} · {exercise.setsLabel}{" "}
              {exercise.targetSetsMax === 1 ? "set" : "sets"}
            </span>
            {exercise.mustDo && (
              <span className="inverted data px-1.5 py-0.5 text-[10px] font-medium uppercase">
                Must do
              </span>
            )}
            {exercise.optional && (
              <span className="data text-[11px] text-muted-foreground uppercase">
                · Optional
              </span>
            )}
          </div>
          <p className="mt-1 text-[14px] leading-5 text-muted-foreground">
            {exercise.progressionSummary}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <StageGauge type={stage} />
          <span className="data text-[12px] text-muted-foreground">
            {workLogs.length}/{exercise.setsLabel}
          </span>
        </div>
      </div>

      {/* Last target + progression suggestions */}
      <div className="space-y-2 border-b border-border px-3 py-2.5 @xl/set:px-4">
        <p className="data text-[12px] leading-5 text-muted-foreground">
          {progression.lastTarget ? (
            <>
              TARGET ({formatShortDate(progression.lastTarget.date)}):{" "}
              <span className="text-foreground">
                {progression.lastTarget.summary}
              </span>
            </>
          ) : (
            "NO PREVIOUS SESSION — FOCUS ON FORM & FULL RANGE"
          )}
        </p>

        <p className="text-[12px] leading-4 text-muted-foreground">
          {repGuidance.label}
          {phase === 2 &&
            " · Set 1: push 3–5 s past stall. Set 2: stop at stall."}
        </p>

        {progression.suggestions.map((suggestion) => (
          <div
            key={suggestion.code}
            className={`border px-3 py-2 text-[13px] leading-5 ${
              suggestion.severity === "warn"
                ? "border-destructive text-destructive"
                : "border-rule text-foreground"
            }`}
          >
            <div className="flex items-start gap-2">
              {suggestion.severity === "warn" && (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <div>
                <p>{suggestion.message}</p>
                {suggestion.nextVariation && (
                  <button
                    type="button"
                    onClick={() => setVariation(suggestion.nextVariation!)}
                    className="data mt-1.5 inline-block border border-current px-2 py-0.5 text-[11px] uppercase hover:opacity-80"
                  >
                    Use {suggestion.nextVariation}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Logged sets today */}
      {logs.length > 0 && (
        <div className="border-b border-border">
          {logs.map((entry) => (
            <div
              key={entry._id}
              className="flex min-h-11 flex-col gap-2 border-b border-border px-3 py-2.5 last:border-b-0 @xl/set:flex-row @xl/set:items-center @xl/set:justify-between @xl/set:px-4"
            >
              <div className="min-w-0 @xl/set:flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="data text-[12px] font-medium">
                    {entry.warmup ? `W${entry.setNo}` : `S${entry.setNo}`}
                  </span>
                  <span className="truncate text-[13.5px]">
                    {entry.variation}
                  </span>
                  {entry.warmup && (
                    <span className="data text-[10px] text-muted-foreground uppercase">
                      WARM-UP
                    </span>
                  )}
                  {entry.toFailure && (
                    <span className="data text-[10px] text-muted-foreground uppercase">
                      TO FAILURE
                    </span>
                  )}
                  {entry.painful && (
                    <span className="data text-[10px] text-destructive uppercase">
                      JOINT PAIN
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 @xl/set:justify-end">
                <span className="data text-[13px] whitespace-nowrap">
                  {entry.weightKg !== undefined ? `${entry.weightKg} kg · ` : ""}
                  {entry.reps} reps
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete set ${entry.setNo}`}
                  onClick={() => removeSet({ id: entry._id })}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick set logger form */}
      <form onSubmit={handleAddSet} className="space-y-3 p-3 @xl/set:p-4">
        <div className="grid grid-cols-1 gap-3 @xl/set:grid-cols-[minmax(0,1fr)_100px_100px]">
          <div className="min-w-0">
            <label
              htmlFor={`var-${exercise.id}`}
              className="signal-label mb-1.5 block"
            >
              Variation
            </label>
            <select
              id={`var-${exercise.id}`}
              value={variation}
              onChange={(e) => {
                const next = e.target.value;
                setVariation(next);
                const found = exercise.variations.find((v) => v.label === next);
                if (found?.defaultWeightKg !== undefined) {
                  setWeightInput(String(found.defaultWeightKg));
                }
              }}
              className={CONTROL_CLASS}
            >
              {exercise.variations.map((v) => (
                <option key={v.label} value={v.label}>
                  {v.label}
                  {v.requiresGym ? " (gym/kit)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 @xl/set:contents">
            <div className="min-w-0">
              <label
                htmlFor={`wt-${exercise.id}`}
                className="signal-label mb-1.5 block"
              >
                Weight (kg)
              </label>
              <input
                id={`wt-${exercise.id}`}
                type="number"
                min={0}
                max={500}
                step="0.5"
                inputMode="decimal"
                placeholder="BW"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor={`reps-${exercise.id}`}
                className="signal-label mb-1.5 block"
              >
                Reps
              </label>
              <input
                id={`reps-${exercise.id}`}
                type="number"
                min={1}
                max={200}
                step={1}
                inputMode="numeric"
                value={repsInput}
                onChange={(e) => setRepsInput(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={warmup}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setWarmup(checked);
                  if (checked) setToFailure(false);
                }}
                className="size-4 accent-foreground"
              />
              Warm-up
            </label>

            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={toFailure}
                disabled={warmup}
                onChange={(e) => setToFailure(e.target.checked)}
                className="size-4 accent-foreground disabled:opacity-50"
              />
              To failure
            </label>

            <label
              className={`inline-flex min-h-9 cursor-pointer items-center gap-2 text-[13px] ${
                painful ? "text-destructive" : ""
              }`}
            >
              <input
                type="checkbox"
                checked={painful}
                onChange={(e) => setPainful(e.target.checked)}
                className="size-4 accent-destructive"
              />
              Joint pain
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onTriggerRest(
                  restSpec.defaultSec,
                  `${exercise.muscle} · Rest (${restSpec.label})`,
                )
              }
              className="data h-9 border border-rule px-3 text-[12px] text-muted-foreground hover:border-foreground hover:text-foreground"
            >
              Rest {restSpec.defaultSec >= 60 ? `${restSpec.defaultSec / 60}m` : `${restSpec.defaultSec}s`}
            </button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Logging…" : "Log set"}
            </Button>
          </div>
        </div>

        {error && <p className="text-[13px] text-destructive">{error}</p>}
      </form>
    </article>
  );
}

export function SetLogger({
  date,
  phase,
  items,
}: {
  date: string;
  phase: 1 | 2;
  items: ExerciseEntryWithProgression[];
}) {
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [autoStartRest, setAutoStartRest] = useState(true);
  const [restTrigger, setRestTrigger] = useState<RestTrigger | null>(null);

  const primary = items.filter((item) => !item.exercise.optional);
  const optional = items.filter((item) => item.exercise.optional);

  function triggerRest(seconds: number, label: string) {
    setRestTrigger({ key: Date.now() + Math.random(), seconds, label });
  }

  return (
    <div className="space-y-6">
      {/* Whole-body warm-up */}
      <section className="border border-rule">
        <button
          type="button"
          onClick={() => setWarmupOpen((prev) => !prev)}
          aria-expanded={warmupOpen}
          className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-tile"
        >
          <div>
            <span className="signal-label text-foreground">
              {DAY_WARMUP_CIRCUIT.title}
            </span>
            <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
              25 air squats · 5 lunges/leg · 1 min jog on the spot (repeat to 5 min)
            </p>
          </div>
          {warmupOpen ? (
            <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          )}
        </button>

        {warmupOpen && (
          <div className="border-t border-border px-4 py-3 text-[13px] leading-6 text-muted-foreground">
            <ul className="list-disc space-y-1 pl-5 text-foreground">
              {DAY_WARMUP_CIRCUIT.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-2">{DAY_WARMUP_CIRCUIT.note}</p>
          </div>
        )}
      </section>

      {/* Rest timer + auto-start toggle */}
      <div className="space-y-2">
        <RestTimer trigger={restTrigger} />
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-muted-foreground">
          <input
            type="checkbox"
            checked={autoStartRest}
            onChange={(e) => setAutoStartRest(e.target.checked)}
            className="size-3.5 accent-foreground"
          />
          Auto-start rest timer when logging a set
        </label>
      </div>

      {/* Primary exercises */}
      <section className="space-y-4">
        <div className="signal-label border-b border-rule pb-2">
          Exercises / {String(primary.length).padStart(2, "0")}
        </div>
        {primary.map((item) => (
          <ExerciseCard
            key={`${date}-${item.exercise.id}`}
            date={date}
            phase={phase}
            item={item}
            autoStartRest={autoStartRest}
            onTriggerRest={triggerRest}
          />
        ))}
      </section>

      {/* Optional exercises kept separate */}
      {optional.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="signal-label border-b border-rule pb-2">
            Optional exercises / {String(optional.length).padStart(2, "0")}
          </div>
          {optional.map((item) => (
            <ExerciseCard
              key={`${date}-${item.exercise.id}`}
              date={date}
              phase={phase}
              item={item}
              autoStartRest={autoStartRest}
              onTriggerRest={triggerRest}
            />
          ))}
        </section>
      )}
    </div>
  );
}
