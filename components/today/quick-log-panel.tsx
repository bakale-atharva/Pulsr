"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { TickBar } from "@/components/datamatics";
import { Button } from "@/components/ui/button";
import { MEAL_LABELS, MEAL_TYPES, type MealType } from "@/lib/calorie-day";
import { addDays, formatShortDate } from "@/lib/dates";
import {
  epochMsToLocalDateTime,
  localDateTimeToEpochMs,
  validateAndSortSleepNight,
} from "@/lib/health/sleep-reference";
import { unknownNutrients } from "@/lib/nutrients";
import { classifySteps } from "@/lib/training/plan";
import { filledGlasses, goalReached } from "@/lib/water";

function nowMs(): number {
  return Date.now();
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return Number.NaN;
  return value;
}

type QuickWaterProps = {
  today: string;
  profile: Doc<"profiles">;
  entries: Doc<"waterEntries">[];
  totalMl: number;
};

function QuickWater({ today, profile, entries, totalMl }: QuickWaterProps) {
  const addWater = useMutation(api.water.add);
  const undoWater = useMutation(api.water.undoLast);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const glasses = filledGlasses(entries, profile.glassMl, profile.waterMax);
  const reached = goalReached(totalMl, profile.waterGoal, profile.glassMl);
  const atLimit = totalMl + profile.glassMl > profile.waterMax * profile.glassMl;

  async function handleAdd() {
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      await addWater({ at: nowMs(), ml: profile.glassMl });
      setStatus(`Added ${profile.glassMl} ml.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add water");
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      const removed = await undoWater({ date: today });
      setStatus(removed ? `Removed ${removed.ml} ml.` : "Nothing to undo.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not undo");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col justify-between border-b border-rule p-4 @3xl/quick:border-r">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Water
          </h3>
          <Link
            href="/water"
            className="signal-label text-muted-foreground hover:text-foreground"
          >
            History
          </Link>
        </div>
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
          {reached
            ? `Goal met (${profile.waterGoal} glasses). Max ${profile.waterMax} glasses/day.`
            : `${profile.waterGoal - glasses} more ${
                profile.waterGoal - glasses === 1 ? "glass" : "glasses"
              } to reach goal.`}
        </p>

        <div className="mt-4">
          <TickBar
            value={glasses}
            max={profile.waterGoal}
            label="Water goal progress"
            readout={`${glasses}/${profile.waterGoal} · ${totalMl} ml`}
          />
        </div>
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || atLimit}
            onClick={handleAdd}
          >
            <span>+{profile.glassMl} ml</span>
            <kbd className="data ml-1 text-[11px] opacity-60 pointer-coarse:hidden">
              W
            </kbd>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || entries.length === 0}
            onClick={handleUndo}
          >
            Undo
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-destructive">
            {error}
          </p>
        )}
        {status && !error && (
          <p role="status" className="mt-2 text-[13px] text-muted-foreground">
            {status}
          </p>
        )}
      </div>
    </section>
  );
}

type QuickMealProps = {
  today: string;
  recipes: Array<{ _id: Id<"recipes">; name: string; servings: number }>;
};

function QuickMeal({ today, recipes }: QuickMealProps) {
  const logRecipe = useMutation(api.meals.logRecipe);
  const logManual = useMutation(api.meals.logManual);

  const [mode, setMode] = useState<"recipe" | "manual">(
    recipes.length > 0 ? "recipe" : "manual",
  );
  const [meal, setMeal] = useState<MealType>("lunch");
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");
  const [servings, setServings] = useState("1");
  const [manualName, setManualName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeRecipeId =
    selectedRecipeId && recipes.some((r) => r._id === selectedRecipeId)
      ? selectedRecipeId
      : recipes[0]?._id ?? "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setStatus(null);

    if (mode === "recipe") {
      if (!activeRecipeId) {
        setError("Create a recipe first or switch to Manual.");
        return;
      }
      const parsedServings = Number(servings);
      if (!Number.isFinite(parsedServings) || parsedServings <= 0) {
        setError("Servings must be greater than 0.");
        return;
      }
      setSaving(true);
      try {
        await logRecipe({
          date: today,
          at: nowMs(),
          meal,
          recipeId: activeRecipeId as Id<"recipes">,
          servings: parsedServings,
        });
        const picked = recipes.find((r) => r._id === activeRecipeId);
        setStatus(`Logged ${picked?.name ?? "recipe"}.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not log recipe");
      } finally {
        setSaving(false);
      }
      return;
    }

    const trimmedName = manualName.trim();
    if (!trimmedName) {
      setError("Enter a meal name.");
      return;
    }
    const parsedKcal = parseOptionalNumber(kcal);
    const parsedProtein = parseOptionalNumber(protein);
    const parsedCarbs = parseOptionalNumber(carbs);
    const parsedFat = parseOptionalNumber(fat);

    if (
      Number.isNaN(parsedKcal) ||
      Number.isNaN(parsedProtein) ||
      Number.isNaN(parsedCarbs) ||
      Number.isNaN(parsedFat)
    ) {
      setError("Nutrition numbers must be 0 or greater.");
      return;
    }

    setSaving(true);
    try {
      const nutrients = {
        ...unknownNutrients(),
        kcal: parsedKcal,
        protein: parsedProtein,
        carbs: parsedCarbs,
        fat: parsedFat,
      };
      await logManual({
        date: today,
        at: nowMs(),
        meal,
        name: trimmedName,
        nutrients,
      });
      setManualName("");
      setKcal("");
      setProtein("");
      setCarbs("");
      setFat("");
      setStatus(`Logged ${trimmedName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log meal");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="border-b border-rule p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Meal
        </h3>
        <div className="flex items-center gap-3">
          <div role="radiogroup" aria-label="Meal entry mode" className="flex border border-rule">
            {(["recipe", "manual"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={mode === option}
                onClick={() => {
                  setMode(option);
                  setError(null);
                  setStatus(null);
                }}
                className={`data h-7 px-2.5 text-[11px] uppercase ${
                  mode === option
                    ? "inverted"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <Link
            href="/calories"
            className="signal-label text-muted-foreground hover:text-foreground"
          >
            Day log
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid gap-3 @xl/quick:grid-cols-2">
          <div>
            <label htmlFor="quick-meal-slot" className="signal-label mb-1.5 block">
              Slot
            </label>
            <select
              id="quick-meal-slot"
              value={meal}
              onChange={(e) => setMeal(e.target.value as MealType)}
              className={CONTROL_CLASS}
            >
              {MEAL_TYPES.map((slot) => (
                <option key={slot} value={slot}>
                  {MEAL_LABELS[slot]}
                </option>
              ))}
            </select>
          </div>

          {mode === "recipe" ? (
            <div>
              <label htmlFor="quick-meal-servings" className="signal-label mb-1.5 block">
                Servings
              </label>
              <input
                id="quick-meal-servings"
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0.25"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>
          ) : (
            <div>
              <label htmlFor="quick-meal-name" className="signal-label mb-1.5 block">
                Name
              </label>
              <input
                id="quick-meal-name"
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Paneer bowl"
                className={CONTROL_CLASS}
              />
            </div>
          )}
        </div>

        {mode === "recipe" ? (
          recipes.length > 0 ? (
            <div>
              <label htmlFor="quick-meal-recipe" className="signal-label mb-1.5 block">
                Recipe
              </label>
              <select
                id="quick-meal-recipe"
                value={activeRecipeId}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className={CONTROL_CLASS}
              >
                {recipes.map((recipe) => (
                  <option key={recipe._id} value={recipe._id}>
                    {recipe.name} ({recipe.servings} srv)
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-[13px] leading-5 text-muted-foreground">
              No saved recipes yet.{" "}
              <Link href="/calories/recipes" className="underline text-foreground">
                Build a recipe
              </Link>{" "}
              or switch to Manual.
            </p>
          )
        ) : (
          <div className="grid grid-cols-2 gap-3 @xl/quick:grid-cols-4">
            <div>
              <label htmlFor="quick-meal-kcal" className="signal-label mb-1.5 block">
                Kcal
              </label>
              <input
                id="quick-meal-kcal"
                type="number"
                inputMode="decimal"
                min="0"
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                placeholder="540"
                className={`${CONTROL_CLASS} data`}
              />
            </div>
            <div>
              <label htmlFor="quick-meal-protein" className="signal-label mb-1.5 block">
                Protein (g)
              </label>
              <input
                id="quick-meal-protein"
                type="number"
                inputMode="decimal"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="35"
                className={`${CONTROL_CLASS} data`}
              />
            </div>
            <div>
              <label htmlFor="quick-meal-carbs" className="signal-label mb-1.5 block">
                Carbs (g)
              </label>
              <input
                id="quick-meal-carbs"
                type="number"
                inputMode="decimal"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="60"
                className={`${CONTROL_CLASS} data`}
              />
            </div>
            <div>
              <label htmlFor="quick-meal-fat" className="signal-label mb-1.5 block">
                Fat (g)
              </label>
              <input
                id="quick-meal-fat"
                type="number"
                inputMode="decimal"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="16"
                className={`${CONTROL_CLASS} data`}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={saving || (mode === "recipe" && recipes.length === 0)}
          >
            {saving ? "Logging…" : "Log meal"}
          </Button>
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
          {status && !error && (
            <p role="status" className="text-[13px] text-muted-foreground">
              {status}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

type SleepDraft = {
  date: string;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  deepMin?: string;
  lightMin?: string;
  remMin?: string;
  awakeMin?: string;
  wakeups?: string;
};

type QuickSleepProps = {
  today: string;
  timeZone: string;
  todayNight: Doc<"sleepNights"> | null;
};

function QuickSleep({ today, timeZone, todayNight }: QuickSleepProps) {
  const saveNight = useMutation(api.sleep.save);
  const [draft, setDraft] = useState<SleepDraft>({ date: today });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeDraft = draft.date === today ? draft : { date: today };
  const initialStart = todayNight
    ? epochMsToLocalDateTime(todayNight.startAt, timeZone)
    : { date: addDays(today, -1), time: "23:40" };
  const initialEnd = todayNight
    ? epochMsToLocalDateTime(todayNight.endAt, timeZone)
    : { date: today, time: "07:10" };

  const startDate = activeDraft.startDate ?? initialStart.date;
  const startTime = activeDraft.startTime ?? initialStart.time;
  const endDate = activeDraft.endDate ?? initialEnd.date;
  const endTime = activeDraft.endTime ?? initialEnd.time;
  const deepMin =
    activeDraft.deepMin ?? (todayNight ? String(todayNight.deepMin) : "");
  const lightMin =
    activeDraft.lightMin ?? (todayNight ? String(todayNight.lightMin) : "");
  const remMin =
    activeDraft.remMin ?? (todayNight ? String(todayNight.remMin) : "");
  const awakeMin =
    activeDraft.awakeMin ?? (todayNight ? String(todayNight.awakeMin) : "");
  const wakeups =
    activeDraft.wakeups ?? (todayNight ? String(todayNight.wakeups) : "0");

  function updateField(field: keyof Omit<SleepDraft, "date">, value: string) {
    setStatus(null);
    setError(null);
    setDraft((prev) => ({
      ...(prev.date === today ? prev : { date: today }),
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setStatus(null);

    let startAt: number;
    let endAt: number;
    try {
      startAt = localDateTimeToEpochMs(startDate, startTime, timeZone);
      endAt = localDateTimeToEpochMs(endDate, endTime, timeZone);
    } catch {
      setError("Enter valid bed and wake times.");
      return;
    }

    const parseMin = (raw: string, label: string): number => {
      if (raw.trim() === "") {
        throw new Error(`Enter ${label}`);
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error(`${label} must be 0 or greater`);
      }
      return Math.round(value);
    };

    let deep: number;
    let light: number;
    let rem: number;
    let awake: number;
    let wakeupCount: number;
    let segments = todayNight ? todayNight.segments : [];

    try {
      deep = parseMin(deepMin, "deep minutes");
      light = parseMin(lightMin, "light minutes");
      rem = parseMin(remMin, "REM minutes");
      awake = parseMin(awakeMin, "awake minutes");
      wakeupCount = parseMin(wakeups, "wakeups");

      segments = validateAndSortSleepNight({
        startAt,
        endAt,
        deepMin: deep,
        lightMin: light,
        remMin: rem,
        awakeMin: awake,
        wakeups: wakeupCount,
        segments,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid sleep values");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveNight({
        ...(todayNight ? { id: todayNight._id } : {}),
        startAt,
        endAt,
        deepMin: deep,
        lightMin: light,
        remMin: rem,
        awakeMin: awake,
        wakeups: wakeupCount,
        segments,
        source: todayNight?.source ?? "manual",
      });
      setDraft({ date: today });
      setStatus(
        saved
          ? `Saved night (${formatShortDate(saved.date)}).`
          : "Sleep saved.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save sleep");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="border-b border-rule p-4 @3xl/quick:border-b-0 @3xl/quick:border-r">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Sleep
        </h3>
        <Link
          href="/sleep"
          className="signal-label text-muted-foreground hover:text-foreground"
        >
          Hypnogram
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="quick-sleep-start" className="signal-label mb-1.5 block">
              Bedtime ({formatShortDate(startDate)})
            </label>
            <input
              id="quick-sleep-start"
              type="time"
              value={startTime}
              onChange={(e) => updateField("startTime", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-sleep-end" className="signal-label mb-1.5 block">
              Wake ({formatShortDate(endDate)})
            </label>
            <input
              id="quick-sleep-end"
              type="time"
              value={endTime}
              onChange={(e) => updateField("endTime", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 @xl/quick:grid-cols-5">
          <div>
            <label htmlFor="quick-sleep-deep" className="signal-label mb-1.5 block">
              Deep
            </label>
            <input
              id="quick-sleep-deep"
              type="number"
              inputMode="numeric"
              min="0"
              value={deepMin}
              onChange={(e) => updateField("deepMin", e.target.value)}
              placeholder="75"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-sleep-light" className="signal-label mb-1.5 block">
              Light
            </label>
            <input
              id="quick-sleep-light"
              type="number"
              inputMode="numeric"
              min="0"
              value={lightMin}
              onChange={(e) => updateField("lightMin", e.target.value)}
              placeholder="255"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-sleep-rem" className="signal-label mb-1.5 block">
              REM
            </label>
            <input
              id="quick-sleep-rem"
              type="number"
              inputMode="numeric"
              min="0"
              value={remMin}
              onChange={(e) => updateField("remMin", e.target.value)}
              placeholder="100"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-sleep-awake" className="signal-label mb-1.5 block">
              Awake
            </label>
            <input
              id="quick-sleep-awake"
              type="number"
              inputMode="numeric"
              min="0"
              value={awakeMin}
              onChange={(e) => updateField("awakeMin", e.target.value)}
              placeholder="20"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-sleep-wakeups" className="signal-label mb-1.5 block">
              Wakeups
            </label>
            <input
              id="quick-sleep-wakeups"
              type="number"
              inputMode="numeric"
              min="0"
              value={wakeups}
              onChange={(e) => updateField("wakeups", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" variant="outline" size="sm" disabled={saving}>
            {saving ? "Saving…" : todayNight ? "Update sleep" : "Save sleep"}
          </Button>
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
          {status && !error && (
            <p role="status" className="text-[13px] text-muted-foreground">
              {status}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

type VitalsDraft = {
  date: string;
  steps?: string;
  avgHr?: string;
  weight?: string;
};

type QuickStepsProps = {
  today: string;
  todayVitals: Doc<"dailyVitals"> | null;
  todayWeight: Doc<"bodyWeights"> | null;
};

function QuickSteps({ today, todayVitals, todayWeight }: QuickStepsProps) {
  const saveVitals = useMutation(api.vitals.saveDailyVitals);
  const logWeight = useMutation(api.vitals.logBodyWeight);
  const [draft, setDraft] = useState<VitalsDraft>({ date: today });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeDraft = draft.date === today ? draft : { date: today };
  const stepsInput =
    activeDraft.steps ??
    (todayVitals?.steps !== undefined ? String(todayVitals.steps) : "");
  const avgHrInput =
    activeDraft.avgHr ??
    (todayVitals?.avgHr !== undefined ? String(todayVitals.avgHr) : "");
  const weightInput =
    activeDraft.weight ??
    (todayWeight?.kg !== undefined ? String(todayWeight.kg) : "");

  const stepStatus = classifySteps(todayVitals?.steps);

  function updateField(field: keyof Omit<VitalsDraft, "date">, value: string) {
    setStatus(null);
    setError(null);
    setDraft((prev) => ({
      ...(prev.date === today ? prev : { date: today }),
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setStatus(null);

    let nextSteps: number | null = null;
    if (stepsInput.trim() !== "") {
      const value = Number(stepsInput);
      if (!Number.isFinite(value) || value < 0 || value > 200_000) {
        setError("Steps must be between 0 and 200,000.");
        return;
      }
      nextSteps = Math.round(value);
    }

    let nextHr: number | null = null;
    if (avgHrInput.trim() !== "") {
      const value = Number(avgHrInput);
      if (!Number.isFinite(value) || value < 25 || value > 240) {
        setError("Average HR must be between 25 and 240 bpm.");
        return;
      }
      nextHr = Math.round(value);
    }

    let nextWeight: number | null = null;
    if (weightInput.trim() !== "") {
      const value = Number(weightInput);
      if (!Number.isFinite(value) || value <= 0 || value > 500) {
        setError("Weight must be greater than 0 kg.");
        return;
      }
      nextWeight = value;
    }

    setSaving(true);
    try {
      const tasks: Promise<unknown>[] = [
        saveVitals({
          date: today,
          steps: nextSteps,
          avgHr: nextHr,
          source: "manual",
        }),
      ];
      if (nextWeight !== null) {
        tasks.push(logWeight({ date: today, kg: nextWeight }));
      }
      await Promise.all(tasks);
      setDraft({ date: today });
      setStatus("Saved vitals.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vitals");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Steps &amp; vitals
        </h3>
        <Link
          href="/training"
          className="signal-label text-muted-foreground hover:text-foreground"
        >
          Trends
        </Link>
      </div>
      <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
        {stepStatus.label}. Target 7,000–10,000 steps/day.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 @xl/quick:grid-cols-3">
          <div>
            <label htmlFor="quick-vitals-steps" className="signal-label mb-1.5 block">
              Steps
            </label>
            <input
              id="quick-vitals-steps"
              type="number"
              inputMode="numeric"
              min="0"
              value={stepsInput}
              onChange={(e) => updateField("steps", e.target.value)}
              placeholder="8500"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="quick-vitals-hr" className="signal-label mb-1.5 block">
              Avg HR
            </label>
            <input
              id="quick-vitals-hr"
              type="number"
              inputMode="numeric"
              min="25"
              max="240"
              value={avgHrInput}
              onChange={(e) => updateField("avgHr", e.target.value)}
              placeholder="68"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div className="col-span-2 @xl/quick:col-span-1">
            <label htmlFor="quick-vitals-weight" className="signal-label mb-1.5 block">
              Weight (kg)
            </label>
            <input
              id="quick-vitals-weight"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="1"
              value={weightInput}
              onChange={(e) => updateField("weight", e.target.value)}
              placeholder="53.7"
              className={`${CONTROL_CLASS} data`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" variant="outline" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save vitals"}
          </Button>
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
          {status && !error && (
            <p role="status" className="text-[13px] text-muted-foreground">
              {status}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

export function QuickLogPanel({
  today,
  profile,
  waterEntries,
  waterTotalMl,
  recipes,
  todayNight,
  todayVitals,
  todayWeight,
}: {
  today: string;
  profile: Doc<"profiles">;
  waterEntries: Doc<"waterEntries">[];
  waterTotalMl: number;
  recipes: Array<{ _id: Id<"recipes">; name: string; servings: number }>;
  todayNight: Doc<"sleepNights"> | null;
  todayVitals: Doc<"dailyVitals"> | null;
  todayWeight: Doc<"bodyWeights"> | null;
}) {
  return (
    <div className="@container/quick grid border-y border-rule @3xl/main:grid-cols-2">
      <QuickWater
        today={today}
        profile={profile}
        entries={waterEntries}
        totalMl={waterTotalMl}
      />
      <QuickMeal today={today} recipes={recipes} />
      <QuickSleep
        today={today}
        timeZone={profile.timeZone}
        todayNight={todayNight}
      />
      <QuickSteps
        today={today}
        todayVitals={todayVitals}
        todayWeight={todayWeight}
      />
    </div>
  );
}
