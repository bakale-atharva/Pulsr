"use client";

import { useState, type FormEvent } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  formatNutrientAmount,
  isCompleteNutrients,
  type NutrientKey,
} from "@/lib/nutrients";
import {
  CONTROL_BASE,
  CONTROL_CLASS,
  NutrientFields,
  emptyNutrientFormValues,
  parseNutrientFormValues,
  type NutrientFormValues,
} from "./nutrient-fields";

type PickerTab = "usda" | "saved" | "manual";

type UsdaCandidate = {
  fdcId: number;
  name: string;
  dataType: string | null;
  brandOwner: string | null;
  per100g: Doc<"foods">["per100g"];
  cachedFoodId: string | null;
};

export function FoodSourceTag({ source }: { source: Doc<"foods">["source"] }) {
  const label = source === "ai" ? "EST" : source === "usda" ? "USDA" : "MANUAL";
  return (
    <span className="data border border-rule px-1.5 py-0.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
      {label}
    </span>
  );
}

export function FoodPicker({
  onSelect,
  initialQuery = "",
  submitLabel = "Use food",
}: {
  onSelect: (food: Doc<"foods">) => void;
  initialQuery?: string;
  submitLabel?: string;
}) {
  const [tab, setTab] = useState<PickerTab>("usda");
  const [queryText, setQueryText] = useState(initialQuery);
  const [usdaResults, setUsdaResults] = useState<UsdaCandidate[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [manualName, setManualName] = useState(initialQuery);
  const [manualValues, setManualValues] = useState<NutrientFormValues>(
    emptyNutrientFormValues,
  );
  const [manualErrors, setManualErrors] = useState<
    Partial<Record<NutrientKey, string>>
  >({});
  const [manualFormError, setManualFormError] = useState<string | null>(null);
  const [savingManual, setSavingManual] = useState(false);

  const savedFoods = useQuery(api.nutrition.listFoods, {
    search: queryText.trim() || undefined,
  });
  const searchUsda = useAction(api.nutrition.searchUsda);
  const importUsdaFood = useAction(api.nutrition.importUsdaFood);
  const estimateFood = useAction(api.nutrition.estimateFoodNutrients);
  const saveManualFood = useMutation(api.nutrition.saveManualFood);

  async function handleUsdaSearch(event?: FormEvent) {
    event?.preventDefault();
    const term = queryText.trim();
    if (!term) return;
    setSearching(true);
    setStatusMessage(null);
    try {
      const result = await searchUsda({ query: term });
      setHasSearched(true);
      if (!result.ok) {
        setUsdaResults([]);
        setStatusMessage(result.message);
      } else {
        setUsdaResults(result.items);
      }
    } catch {
      setStatusMessage("USDA search failed. Use saved foods or manual entry.");
    } finally {
      setSearching(false);
    }
  }

  async function handlePickUsda(fdcId: number) {
    setImportingId(fdcId);
    setStatusMessage(null);
    try {
      const result = await importUsdaFood({ fdcId });
      if (!result.ok) {
        setStatusMessage(result.message);
        setManualName(queryText.trim());
        setTab("manual");
        return;
      }
      onSelect(result.food);
    } catch {
      setStatusMessage("Could not load food details. Enter nutrients manually.");
      setManualName(queryText.trim());
      setTab("manual");
    } finally {
      setImportingId(null);
    }
  }

  async function handleEstimateAi() {
    const label = queryText.trim();
    if (!label) return;
    setEstimating(true);
    setStatusMessage(null);
    try {
      const result = await estimateFood({ label });
      if (!result.ok) {
        setStatusMessage(result.message);
        setManualName(label);
        setTab("manual");
        return;
      }
      onSelect(result.food);
    } catch {
      setStatusMessage("Free AI estimate failed. Enter nutrients manually.");
      setManualName(label);
      setTab("manual");
    } finally {
      setEstimating(false);
    }
  }

  async function handleSaveManual(event: FormEvent) {
    event.preventDefault();
    setManualFormError(null);
    const name = manualName.trim();
    if (!name) {
      setManualFormError("Enter a food name");
      return;
    }
    const { nutrients, errors } = parseNutrientFormValues(manualValues);
    setManualErrors(errors);
    if (!nutrients) {
      return;
    }
    setSavingManual(true);
    try {
      const saved = await saveManualFood({ name, per100g: nutrients });
      if (saved) {
        setManualName("");
        setManualValues(emptyNutrientFormValues());
        onSelect(saved);
      }
    } catch (error) {
      setManualFormError(
        error instanceof Error ? error.message : "Could not save food",
      );
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="border border-rule p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div role="radiogroup" aria-label="Food source" className="flex border border-rule">
          {(
            [
              { id: "usda", label: "USDA" },
              { id: "saved", label: "Saved" },
              { id: "manual", label: "Manual" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={tab === option.id}
              onClick={() => setTab(option.id)}
              className={`data h-8 px-3 text-[12px] uppercase ${
                tab === option.id
                  ? "inverted"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className="data text-[11px] text-muted-foreground">
          PER 100 G
        </span>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="mt-3 border border-destructive/50 p-3 text-[13px] leading-5 text-foreground"
        >
          {statusMessage}
        </div>
      )}

      {tab !== "manual" && (
        <div className="mt-4">
          <form
            onSubmit={handleUsdaSearch}
            className="flex flex-col gap-2 @xl/main:flex-row"
          >
            <input
              type="text"
              value={queryText}
              onChange={(event) => setQueryText(event.target.value)}
              placeholder="Search food name (e.g. chicken breast, rolled oats)"
              aria-label="Food search"
              className={`${CONTROL_BASE} w-full min-w-0 @xl/main:flex-1`}
            />
            {tab === "usda" && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={searching || !queryText.trim()}
                >
                  {searching ? "Searching..." : "Search USDA"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={estimating || !queryText.trim()}
                  onClick={handleEstimateAi}
                >
                  {estimating ? "Estimating..." : "Estimate AI"}
                </Button>
              </div>
            )}
          </form>
          <p className="mt-2 text-[12px] leading-5 text-muted-foreground">
            Only the food text entered here is sent to USDA or a free AI model (which may log prompts).
          </p>
        </div>
      )}

      {tab === "usda" && (
        <div className="mt-4">
          {usdaResults.length > 0 ? (
            <div className="border-t border-rule">
              {usdaResults.map((item) => {
                const complete = isCompleteNutrients(item.per100g);
                return (
                  <div
                    key={item.fdcId}
                    className="flex flex-col gap-2.5 border-b border-border py-3 @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                  >
                    <div className="min-w-0 @xl/main:flex-1">
                      <p className="truncate text-[14px] leading-5 font-medium">
                        {item.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="data text-muted-foreground">
                          {formatNutrientAmount(item.per100g.kcal, "kcal", 0)} · P{" "}
                          {formatNutrientAmount(item.per100g.protein, "g")} · C{" "}
                          {formatNutrientAmount(item.per100g.carbs, "g")} · F{" "}
                          {formatNutrientAmount(item.per100g.fat, "g")}
                        </span>
                        {item.dataType && (
                          <span className="data border border-rule px-1 py-0.5 text-[10px] text-muted-foreground uppercase">
                            {item.dataType}
                          </span>
                        )}
                        {!complete && (
                          <span className="data text-[10px] text-muted-foreground uppercase">
                            INCOMPLETE
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="shrink-0 self-start @xl/main:self-auto"
                      disabled={importingId === item.fdcId}
                      onClick={() => handlePickUsda(item.fdcId)}
                    >
                      {importingId === item.fdcId ? "Saving..." : submitLabel}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : hasSearched ? (
            <div className="border border-rule p-4 text-[13px] leading-5 text-muted-foreground">
              No USDA results matched. Try Estimate AI or{" "}
              <button
                type="button"
                onClick={() => {
                  setManualName(queryText.trim());
                  setTab("manual");
                }}
                className="text-foreground underline underline-offset-4"
              >
                enter nutrients manually
              </button>
              .
            </div>
          ) : null}
        </div>
      )}

      {tab === "saved" && (
        <div className="mt-4">
          {savedFoods === undefined ? (
            <div className="h-20 animate-pulse bg-muted" />
          ) : savedFoods.length === 0 ? (
            <div className="border border-rule p-4 text-[13px] leading-5 text-muted-foreground">
              No saved foods match yet. Search USDA or add one manually.
            </div>
          ) : (
            <div className="border-t border-rule">
              {savedFoods.map((food) => {
                const complete = isCompleteNutrients(food.per100g);
                return (
                  <div
                    key={food._id}
                    className="flex flex-col gap-2.5 border-b border-border py-3 @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                  >
                    <div className="min-w-0 @xl/main:flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[14px] leading-5 font-medium">
                          {food.name}
                        </p>
                        <FoodSourceTag source={food.source} />
                        {!complete && (
                          <span className="data text-[10px] text-muted-foreground uppercase">
                            INCOMPLETE
                          </span>
                        )}
                      </div>
                      <p className="data mt-1 text-[11px] text-muted-foreground">
                        {formatNutrientAmount(food.per100g.kcal, "kcal", 0)} · P{" "}
                        {formatNutrientAmount(food.per100g.protein, "g")} · C{" "}
                        {formatNutrientAmount(food.per100g.carbs, "g")} · F{" "}
                        {formatNutrientAmount(food.per100g.fat, "g")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="shrink-0 self-start @xl/main:self-auto"
                      onClick={() => onSelect(food)}
                    >
                      {submitLabel}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "manual" && (
        <form onSubmit={handleSaveManual} className="mt-4 space-y-4">
          <div>
            <label htmlFor="manual-food-name" className="signal-label mb-1.5 block">
              Food name
            </label>
            <input
              id="manual-food-name"
              type="text"
              value={manualName}
              onChange={(event) => setManualName(event.target.value)}
              placeholder="e.g. Homemade paneer"
              className={CONTROL_CLASS}
            />
          </div>
          <NutrientFields
            idPrefix="manual-food"
            values={manualValues}
            errors={manualErrors}
            onChange={(key, nextValue) =>
              setManualValues((prev) => ({ ...prev, [key]: nextValue }))
            }
          />
          {manualFormError && (
            <p className="text-[13px] text-destructive">{manualFormError}</p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={savingManual}>
              {savingManual ? "Saving..." : "Save and select food"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
