"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  TickBar,
  type FigureFact,
} from "@/components/datamatics";
import { Button } from "@/components/ui/button";
import { CalorieChart } from "@/components/calories/calorie-chart";
import { FoodPicker, FoodSourceTag } from "@/components/calories/food-picker";
import {
  CONTROL_BASE,
  CONTROL_CLASS,
  NutrientFields,
  emptyNutrientFormValues,
  parseNutrientFormValues,
  type NutrientFormValues,
} from "@/components/calories/nutrient-fields";
import {
  MEAL_LABELS,
  MEAL_TYPES,
  type MealType,
} from "@/lib/calorie-day";
import { addDays, formatShortDate, todayIn } from "@/lib/dates";
import { calculateEnergyTargets } from "@/lib/health/energy";
import {
  NUTRIENT_KEYS,
  NUTRIENT_META,
  formatNutrientAmount,
  isCompleteNutrients,
  type NutrientKey,
} from "@/lib/nutrients";
import { formatClockTime } from "@/lib/water";

type LogMode = "recipe" | "food" | "manual";

function CaloriesSkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading calories</span>
      <div className="px-3 pt-6 @3xl/main:px-6">
        <div className="h-16 w-64 rounded-[2px] bg-muted" />
        <div className="mt-8 grid grid-cols-2 border-y border-rule @3xl/main:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="h-24 border-b border-r border-rule" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CaloriesPage() {
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (profile === undefined) {
    return <CaloriesSkeleton />;
  }

  if (profile === null) {
    return (
      <div className="pb-12">
        <PageHeader title="Calories" />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Set up your profile"
            body="Pulsr needs your stats before calculating daily calorie targets."
            action={
              <Link
                href="/welcome"
                className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
              >
                Start setup
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return <CaloriesBoard profile={profile} />;
}

function CaloriesBoard({ profile }: { profile: Doc<"profiles"> }) {
  const today = todayIn(profile.timeZone);
  const [selectedDate, setSelectedDate] = useState(today);
  const [windowDays, setWindowDays] = useState<14 | 30>(14);

  const dayData = useQuery(api.meals.day, { date: selectedDate });
  const rangeStart = addDays(today, -(windowDays - 1));
  const rangeData = useQuery(api.meals.range, {
    startDate: rangeStart,
    endDate: today,
  });
  const recipes = useQuery(api.recipes.list, { includeArchived: false });

  const logRecipe = useMutation(api.meals.logRecipe);
  const logFood = useMutation(api.meals.logFood);
  const logManual = useMutation(api.meals.logManual);
  const removeMeal = useMutation(api.meals.remove);

  const [logMode, setLogMode] = useState<LogMode>("recipe");
  const [mealSlot, setMealSlot] = useState<MealType>("lunch");
  const [logError, setLogError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Recipe mode
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");
  const [recipeServings, setRecipeServings] = useState("1");

  // Food mode
  const [pickedFood, setPickedFood] = useState<Doc<"foods"> | null>(null);
  const [foodGrams, setFoodGrams] = useState("100");

  // Manual mode
  const [manualName, setManualName] = useState("");
  const [manualValues, setManualValues] = useState<NutrientFormValues>(
    emptyNutrientFormValues,
  );
  const [manualErrors, setManualErrors] = useState<
    Partial<Record<NutrientKey, string>>
  >({});

  if (dayData === undefined || rangeData === undefined || recipes === undefined) {
    return <CaloriesSkeleton />;
  }

  const { entries, target, summary } = dayData;
  const activeRecipeId =
    selectedRecipeId && recipes.some((r) => r._id === selectedRecipeId)
      ? selectedRecipeId
      : recipes[0]?._id ?? "";

  const energy = calculateEnergyTargets({
    weightKg: profile.weightKg,
    bodyFatPct: profile.bodyFatPct,
    surplusMin: profile.surplusMin,
    surplusMax: profile.surplusMax,
    ...(profile.calorieOverride === undefined
      ? {}
      : { calorieOverride: profile.calorieOverride }),
  });

  const targetText =
    target.minKcal === target.maxKcal
      ? `${target.minKcal}`
      : `${target.minKcal}–${target.maxKcal}`;

  const loggedKcalValue =
    summary.total.kcal === null
      ? "INCOMPLETE"
      : `${Math.round(summary.total.kcal)} KCAL`;

  const proteinValue =
    summary.total.protein === null
      ? "INCOMPLETE"
      : `${Math.round(summary.total.protein)}/${target.proteinG} G`;

  const facts: FigureFact[] = [
    {
      label: target.paused
        ? "Target · Paused"
        : target.isRest
          ? "Target · Rest"
          : "Target · Training",
      value: targetText,
    },
    { label: "Logged", value: loggedKcalValue },
    { label: "Protein", value: proteinValue },
    {
      label: "Meals",
      value: `${String(entries.length).padStart(2, "0")}${
        summary.hasEstimate ? " · EST" : ""
      }`,
    },
  ];

  async function handleLogRecipe(event: FormEvent) {
    event.preventDefault();
    setLogError(null);
    if (!activeRecipeId) {
      setLogError("Create a recipe first");
      return;
    }
    const servings = Number(recipeServings);
    if (!Number.isFinite(servings) || servings <= 0) {
      setLogError("Enter servings greater than 0");
      return;
    }
    setSubmitting(true);
    try {
      await logRecipe({
        date: selectedDate,
        at: Date.now(),
        meal: mealSlot,
        recipeId: activeRecipeId as Id<"recipes">,
        servings,
      });
      setRecipeServings("1");
    } catch (error) {
      setLogError(
        error instanceof Error ? error.message : "Could not log recipe",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogFood(event: FormEvent) {
    event.preventDefault();
    setLogError(null);
    if (!pickedFood) {
      setLogError("Select a food first");
      return;
    }
    const grams = Number(foodGrams);
    if (!Number.isFinite(grams) || grams <= 0) {
      setLogError("Enter grams greater than 0");
      return;
    }
    setSubmitting(true);
    try {
      await logFood({
        date: selectedDate,
        at: Date.now(),
        meal: mealSlot,
        foodId: pickedFood._id,
        grams,
      });
      setPickedFood(null);
      setFoodGrams("100");
    } catch (error) {
      setLogError(error instanceof Error ? error.message : "Could not log food");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogManual(event: FormEvent) {
    event.preventDefault();
    setLogError(null);
    const name = manualName.trim();
    if (!name) {
      setLogError("Enter a meal name");
      return;
    }
    const { nutrients, errors } = parseNutrientFormValues(manualValues);
    setManualErrors(errors);
    if (!nutrients) {
      return;
    }
    setSubmitting(true);
    try {
      await logManual({
        date: selectedDate,
        at: Date.now(),
        meal: mealSlot,
        name,
        nutrients,
      });
      setManualName("");
      setManualValues(emptyNutrientFormValues());
    } catch (error) {
      setLogError(
        error instanceof Error ? error.message : "Could not log meal",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const tabs = [
    { href: "/calories", label: "Day", active: true },
    { href: "/calories/recipes", label: "Recipes", active: false },
  ];

  const dayMeta = target.paused
    ? "PAUSED · REST DAY"
    : target.planDay !== null && target.planWeek !== null
      ? `W${String(target.planWeek).padStart(2, "0")} D${target.planDay} · ${
          target.isRest ? "REST" : "TRAINING"
        }`
      : target.isRest
        ? "REST DAY"
        : "TRAINING DAY";

  return (
    <div className="pb-12">
      <PageHeader
        title="Calories"
        keyValue={formatShortDate(selectedDate)}
        meta={
          <>
            {dayMeta}
            <br />
            {selectedDate}
          </>
        }
        tabs={tabs}
        actions={
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedDate((d) => addDays(d, -1))}
            >
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={selectedDate === today}
              onClick={() => setSelectedDate(today)}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedDate((d) => addDays(d, 1))}
            >
              Next
            </Button>
          </div>
        }
      />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Macros &amp; nutrients
          </h2>
          <div className="flex items-center gap-2">
            {summary.hasEstimate && (
              <span className="data border border-rule px-1.5 py-0.5 text-[10px] uppercase">
                EST
              </span>
            )}
            {!summary.isComplete && (
              <span className="data border border-rule px-1.5 py-0.5 text-[10px] text-muted-foreground uppercase">
                INCOMPLETE
              </span>
            )}
          </div>
        </div>

        <div className="space-y-3 border border-rule p-4">
          <div className="flex flex-col gap-1">
            <span className="signal-label">Calories</span>
            <TickBar
              label="Daily calories"
              value={summary.total.kcal ?? 0}
              max={target.maxKcal}
              readout={
                summary.total.kcal === null
                  ? "incomplete"
                  : `${Math.round(summary.total.kcal)}/${target.maxKcal}`
              }
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="signal-label">Protein</span>
            <TickBar
              label="Daily protein"
              value={summary.total.protein ?? 0}
              max={target.proteinG}
              readout={
                summary.total.protein === null
                  ? "incomplete"
                  : `${Math.round(summary.total.protein)}/${target.proteinG} g`
              }
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 border-t border-l border-rule @xl/main:grid-cols-4 @3xl/main:grid-cols-6">
          {NUTRIENT_KEYS.filter((k) => k !== "kcal" && k !== "protein").map(
            (key) => {
              const meta = NUTRIENT_META[key];
              const value = summary.total[key];
              return (
                <div
                  key={key}
                  className="border-r border-b border-rule px-3 py-2.5"
                >
                  <div className="signal-label">{meta.label}</div>
                  <div
                    className={`data mt-1.5 text-[13px] ${
                      value === null ? "text-muted-foreground" : ""
                    }`}
                  >
                    {formatNutrientAmount(value, meta.unit, meta.decimals)}
                  </div>
                </div>
              );
            },
          )}
        </div>
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Log meal
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Meal slot" className="flex border border-rule">
              {MEAL_TYPES.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  role="radio"
                  aria-checked={mealSlot === slot}
                  onClick={() => setMealSlot(slot)}
                  className={`data h-8 px-2.5 text-[11px] uppercase ${
                    mealSlot === slot
                      ? "inverted"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {MEAL_LABELS[slot]}
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label="Log method" className="flex border border-rule">
              {(
                [
                  { id: "recipe", label: "Recipe" },
                  { id: "food", label: "Food" },
                  { id: "manual", label: "Manual" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={logMode === mode.id}
                  onClick={() => {
                    setLogMode(mode.id);
                    setLogError(null);
                  }}
                  className={`data h-8 px-3 text-[11px] uppercase ${
                    logMode === mode.id
                      ? "inverted"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {logError && (
          <p className="mb-3 text-[13px] text-destructive">{logError}</p>
        )}

        {logMode === "recipe" && (
          <div className="border border-rule p-4">
            {recipes.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[14px] text-muted-foreground">
                  No recipes saved yet. Build one or switch to Food / Manual.
                </p>
                <Link
                  href="/calories/recipes"
                  className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
                >
                  Open recipes
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleLogRecipe}
                className="@container/fields grid gap-4 @xl/fields:grid-cols-[minmax(0,1fr)_140px_auto] @xl/fields:items-end"
              >
                <div>
                  <label
                    htmlFor="log-recipe-select"
                    className="signal-label mb-2 block"
                  >
                    Recipe
                  </label>
                  <select
                    id="log-recipe-select"
                    value={activeRecipeId}
                    onChange={(event) => setSelectedRecipeId(event.target.value)}
                    className={CONTROL_CLASS}
                  >
                    {recipes.map((recipe) => (
                      <option key={recipe._id} value={recipe._id}>
                        {recipe.name} (
                        {formatNutrientAmount(
                          recipe.perServingNutrients.kcal,
                          "kcal/srv",
                          0,
                        )}
                        )
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="log-recipe-servings"
                    className="signal-label mb-2 block"
                  >
                    Servings
                  </label>
                  <input
                    id="log-recipe-servings"
                    type="number"
                    min={0.25}
                    step="any"
                    value={recipeServings}
                    onChange={(event) => setRecipeServings(event.target.value)}
                    className={`${CONTROL_CLASS} data`}
                  />
                </div>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Logging..." : "Log recipe"}
                </Button>
              </form>
            )}
          </div>
        )}

        {logMode === "food" && (
          <div className="space-y-4">
            {pickedFood && (
              <form
                onSubmit={handleLogFood}
                className="flex flex-col gap-4 border border-foreground p-4 @xl/main:flex-row @xl/main:items-end @xl/main:justify-between"
              >
                <div className="min-w-0 @xl/main:flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="signal-label text-foreground">Selected</span>
                    <FoodSourceTag source={pickedFood.source} />
                  </div>
                  <p className="mt-1 truncate text-[15px] font-medium">
                    {pickedFood.name}
                  </p>
                  <p className="data mt-0.5 text-[12px] text-muted-foreground">
                    Per 100g: {formatNutrientAmount(pickedFood.per100g.kcal, "kcal", 0)} · P{" "}
                    {formatNutrientAmount(pickedFood.per100g.protein, "g")}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label
                      htmlFor="log-food-grams"
                      className="signal-label mb-1.5 block"
                    >
                      Grams
                    </label>
                    <input
                      id="log-food-grams"
                      type="number"
                      min={1}
                      step="any"
                      value={foodGrams}
                      onChange={(event) => setFoodGrams(event.target.value)}
                      className={`${CONTROL_BASE} data w-24`}
                    />
                  </div>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Logging..." : "Log food"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPickedFood(null)}
                  >
                    Clear
                  </Button>
                </div>
              </form>
            )}
            <FoodPicker
              submitLabel="Select to log"
              onSelect={(food) => setPickedFood(food)}
            />
          </div>
        )}

        {logMode === "manual" && (
          <form onSubmit={handleLogManual} className="space-y-4 border border-rule p-4">
            <div>
              <label
                htmlFor="manual-meal-name"
                className="signal-label mb-1.5 block"
              >
                Meal name
              </label>
              <input
                id="manual-meal-name"
                type="text"
                value={manualName}
                onChange={(event) => setManualName(event.target.value)}
                placeholder="e.g. Post-workout shake"
                className={CONTROL_CLASS}
              />
            </div>
            <NutrientFields
              idPrefix="manual-meal"
              values={manualValues}
              errors={manualErrors}
              onChange={(key, nextValue) =>
                setManualValues((prev) => ({ ...prev, [key]: nextValue }))
              }
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Logging..." : "Log manual meal"}
              </Button>
            </div>
          </form>
        )}
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Meals on {formatShortDate(selectedDate)}
          </h2>
          <span className="data text-[12px] text-muted-foreground">
            {String(entries.length).padStart(2, "0")} LOGGED
          </span>
        </div>

        {entries.length === 0 ? (
          <EmptyState
            title="No meals logged"
            body="Log a recipe, a USDA or saved food, or a quick manual entry above."
          />
        ) : (
          <div className="space-y-6">
            {MEAL_TYPES.map((slot) => {
              const items = summary.grouped[slot];
              if (items.length === 0) return null;
              return (
                <div key={slot}>
                  <h3 className="signal-label mb-2 flex items-center gap-2 border-t border-rule pt-4">
                    <span className="text-foreground">{MEAL_LABELS[slot]}</span>
                    <span>/ {String(items.length).padStart(2, "0")}</span>
                  </h3>
                  <div className="border-t border-border">
                    {items.map((entry) => {
                      const complete = isCompleteNutrients(entry.nutrients);
                      const portion =
                        entry.servings !== undefined
                          ? `${entry.servings} SRV`
                          : entry.grams !== undefined
                            ? `${entry.grams} G`
                            : "MANUAL";
                      return (
                        <div
                          key={entry._id}
                          className="flex flex-col gap-2 border-b border-border py-3 hover:bg-tile @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2.5 @xl/main:flex-1">
                            <span className="data shrink-0 text-[12px] text-muted-foreground">
                              {formatClockTime(entry.at, profile.timeZone)}
                            </span>
                            <span className="truncate text-[14px]">
                              {entry.name}
                            </span>
                            {entry.hasEstimate && (
                              <span className="data border border-rule px-1 py-0.5 text-[10px] uppercase">
                                EST
                              </span>
                            )}
                            {!complete && (
                              <span className="data text-[10px] text-muted-foreground uppercase">
                                INCOMPLETE
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3 @xl/main:justify-end">
                            <div className="flex items-center gap-3">
                              <span className="data text-[11px] text-muted-foreground">
                                {portion}
                              </span>
                              <span className="data text-[12px]">
                                {formatNutrientAmount(
                                  entry.nutrients.kcal,
                                  "kcal",
                                  0,
                                )}
                              </span>
                              <span className="data text-[12px] text-muted-foreground">
                                P {formatNutrientAmount(entry.nutrients.protein, "g")}
                              </span>
                            </div>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => removeMeal({ id: entry._id })}
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Calorie trend
          </h2>
          <div role="radiogroup" aria-label="History range" className="flex border border-rule">
            {([14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                role="radio"
                aria-checked={windowDays === days}
                onClick={() => setWindowDays(days)}
                className={`data h-8 px-3 text-[12px] uppercase ${
                  windowDays === days
                    ? "inverted"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>
        <CalorieChart
          days={rangeData}
          windowDays={windowDays}
          trainingMin={energy.training.min}
          trainingMax={energy.training.max}
          restMin={energy.rest.min}
          restMax={energy.rest.max}
        />
      </section>
    </div>
  );
}
