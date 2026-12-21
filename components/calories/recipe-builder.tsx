"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAction, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type { EnrichedRecipe } from "@/convex/recipes";
import { PageHeader } from "@/components/datamatics";
import { Button } from "@/components/ui/button";
import {
  formatNutrientAmount,
  isCompleteNutrients,
  perServingNutrients,
  scaleNutrients,
  sumIngredientNutrients,
} from "@/lib/nutrients";
import { CONTROL_BASE, CONTROL_CLASS, NutrientTable } from "./nutrient-fields";
import { FoodPicker, FoodSourceTag } from "./food-picker";

type DraftIngredient = {
  key: string;
  foodId: Id<"foods">;
  label: string;
  grams: number;
  gramsInput: string;
  food: Doc<"foods">;
};

type ParsedRow = {
  key: string;
  label: string;
  grams: number;
  gramsInput: string;
  confirmed: boolean;
  resolving: boolean;
  candidates: Array<{
    fdcId: number;
    name: string;
    dataType: string | null;
    per100g: Doc<"foods">["per100g"];
  }>;
  error: string | null;
};

export function RecipeBuilder({ recipe }: { recipe: EnrichedRecipe }) {
  const router = useRouter();
  const updateRecipe = useMutation(api.recipes.update);
  const setArchived = useMutation(api.recipes.setArchived);
  const removeRecipe = useMutation(api.recipes.remove);
  const parseRecipeText = useAction(api.nutrition.parseRecipeText);
  const searchUsda = useAction(api.nutrition.searchUsda);
  const importUsdaFood = useAction(api.nutrition.importUsdaFood);
  const estimateFood = useAction(api.nutrition.estimateFoodNutrients);

  const [name, setName] = useState(recipe.name);
  const [servingsInput, setServingsInput] = useState(String(recipe.servings));
  const [notes, setNotes] = useState(recipe.notes ?? "");
  const [ingredients, setIngredients] = useState<DraftIngredient[]>(() =>
    recipe.resolvedIngredients
      .filter((item): item is typeof item & { food: Doc<"foods"> } => item.food !== null)
      .map((item, idx) => ({
        key: `${item.foodId}-${idx}`,
        foodId: item.foodId,
        label: item.label,
        grams: item.grams,
        gramsInput: String(item.grams),
        food: item.food,
      })),
  );

  const [addGrams, setAddGrams] = useState("100");
  const [showPicker, setShowPicker] = useState(false);

  const [pasteText, setPasteText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseMessage, setParseMessage] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);

  const [viewMode, setViewMode] = useState<"serving" | "total">("serving");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const parsedServings = Number(servingsInput);
  const validServings =
    Number.isFinite(parsedServings) && parsedServings > 0 ? parsedServings : 1;

  const totalNutrients = sumIngredientNutrients(
    ingredients.map((item) => ({
      grams: item.grams,
      per100g: item.food.per100g,
    })),
  );
  const perServing = perServingNutrients(totalNutrients, validServings);
  const hasEstimate = ingredients.some((item) => item.food.source === "ai");
  const displayedNutrients = viewMode === "serving" ? perServing : totalNutrients;

  async function handleSave(event?: FormEvent) {
    event?.preventDefault();
    setSaveMessage(null);
    if (!name.trim()) {
      setSaveMessage("Recipe name is required");
      return;
    }
    if (!Number.isFinite(parsedServings) || parsedServings <= 0) {
      setSaveMessage("Servings must be greater than 0");
      return;
    }
    if (ingredients.some((item) => !Number.isFinite(item.grams) || item.grams <= 0)) {
      setSaveMessage("Every ingredient needs grams greater than 0");
      return;
    }
    setSaving(true);
    try {
      await updateRecipe({
        id: recipe._id,
        name: name.trim(),
        servings: parsedServings,
        ingredients: ingredients.map((item) => ({
          foodId: item.foodId,
          label: item.label.trim() || item.food.name,
          grams: item.grams,
        })),
        notes: notes.trim() || undefined,
      });
      setSaveMessage("Saved");
    } catch (error) {
      setSaveMessage(
        error instanceof Error ? error.message : "Could not save recipe",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleParseText() {
    const text = pasteText.trim();
    if (!text) return;
    setParsing(true);
    setParseMessage(null);
    try {
      const result = await parseRecipeText({ text });
      if (!result.ok) {
        setParseMessage(result.message);
        setShowPicker(true);
        return;
      }

      const rows: ParsedRow[] = result.ingredients.map((item, idx) => ({
        key: `${Date.now()}-${idx}`,
        label: item.label,
        grams: item.grams,
        gramsInput: String(item.grams),
        confirmed: false,
        resolving: true,
        candidates: [],
        error: null,
      }));
      setParsedRows(rows);

      await Promise.all(
        rows.map(async (row) => {
          const search = await searchUsda({ query: row.label });
          setParsedRows((prev) =>
            prev.map((curr) =>
              curr.key === row.key
                ? {
                    ...curr,
                    resolving: false,
                    candidates: search.ok ? search.items.slice(0, 4) : [],
                    error: search.ok ? null : search.message,
                  }
                : curr,
            ),
          );
        }),
      );
    } catch {
      setParseMessage("AI recipe parser is unavailable. Add ingredients manually.");
      setShowPicker(true);
    } finally {
      setParsing(false);
    }
  }

  async function confirmParsedCandidate(rowKey: string, fdcId: number) {
    const row = parsedRows.find((r) => r.key === rowKey);
    if (!row) return;
    setParsedRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, resolving: true, error: null } : r)),
    );
    const result = await importUsdaFood({ fdcId });
    if (!result.ok) {
      setParsedRows((prev) =>
        prev.map((r) =>
          r.key === rowKey ? { ...r, resolving: false, error: result.message } : r,
        ),
      );
      return;
    }
    setIngredients((prev) => [
      ...prev,
      {
        key: `${result.food._id}-${Date.now()}`,
        foodId: result.food._id,
        label: row.label,
        grams: row.grams,
        gramsInput: String(row.grams),
        food: result.food,
      },
    ]);
    setParsedRows((prev) =>
      prev.map((r) =>
        r.key === rowKey ? { ...r, resolving: false, confirmed: true } : r,
      ),
    );
  }

  async function estimateParsedRow(rowKey: string) {
    const row = parsedRows.find((r) => r.key === rowKey);
    if (!row) return;
    setParsedRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, resolving: true, error: null } : r)),
    );
    const result = await estimateFood({ label: row.label });
    if (!result.ok) {
      setParsedRows((prev) =>
        prev.map((r) =>
          r.key === rowKey ? { ...r, resolving: false, error: result.message } : r,
        ),
      );
      setShowPicker(true);
      return;
    }
    setIngredients((prev) => [
      ...prev,
      {
        key: `${result.food._id}-${Date.now()}`,
        foodId: result.food._id,
        label: row.label,
        grams: row.grams,
        gramsInput: String(row.grams),
        food: result.food,
      },
    ]);
    setParsedRows((prev) =>
      prev.map((r) =>
        r.key === rowKey ? { ...r, resolving: false, confirmed: true } : r,
      ),
    );
  }

  function handleSelectManualIngredient(food: Doc<"foods">) {
    const grams = Number(addGrams);
    const validGrams = Number.isFinite(grams) && grams > 0 ? grams : 100;
    setIngredients((prev) => [
      ...prev,
      {
        key: `${food._id}-${Date.now()}`,
        foodId: food._id,
        label: food.name,
        grams: validGrams,
        gramsInput: String(validGrams),
        food,
      },
    ]);
    setShowPicker(false);
  }

  async function handleToggleArchive() {
    await setArchived({ id: recipe._id, archived: !recipe.archived });
  }

  async function handleDelete() {
    await removeRecipe({ id: recipe._id });
    router.push("/calories/recipes");
  }

  return (
    <div className="pb-12">
      <PageHeader
        title={name.trim() || "Untitled recipe"}
        keyValue={`${validServings} SERVINGS`}
        breadcrumb={{ href: "/calories/recipes", label: "Back to recipes" }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleArchive}
            >
              {recipe.archived ? "Unarchive" : "Archive"}
            </Button>
            {!confirmDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
              >
                Confirm delete
              </Button>
            )}
            <Button type="button" onClick={() => handleSave()} disabled={saving}>
              {saving ? "Saving..." : "Save recipe"}
            </Button>
          </div>
        }
      />

      {saveMessage && (
        <div className="border-b border-rule px-3 py-2.5 @3xl/main:px-6">
          <p className="data text-[12px] text-foreground">{saveMessage}</p>
        </div>
      )}

      <div className="grid border-t border-rule @3xl/main:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 px-3 py-6 @3xl/main:px-6">
          <form onSubmit={handleSave} className="@container/fields space-y-8">
            <section className="grid gap-4 @xl/fields:grid-cols-[minmax(0,1fr)_140px]">
              <div>
                <label htmlFor="recipe-name" className="signal-label mb-2 block">
                  Recipe name
                </label>
                <input
                  id="recipe-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={CONTROL_CLASS}
                />
              </div>
              <div>
                <label
                  htmlFor="recipe-servings"
                  className="signal-label mb-2 block"
                >
                  Servings
                </label>
                <input
                  id="recipe-servings"
                  type="number"
                  min={0.25}
                  step="any"
                  value={servingsInput}
                  onChange={(event) => setServingsInput(event.target.value)}
                  className={`${CONTROL_CLASS} data`}
                />
              </div>
              <div className="@xl/fields:col-span-2">
                <label htmlFor="recipe-notes" className="signal-label mb-2 block">
                  Notes
                </label>
                <input
                  id="recipe-notes"
                  type="text"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Optional prep notes"
                  className={CONTROL_CLASS}
                />
              </div>
            </section>

            <section className="border-t border-rule pt-6">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
                  Paste ingredients
                </h2>
                <span className="data text-[11px] text-muted-foreground">
                  FREE AI + USDA MATCH
                </span>
              </div>
              <p className="mb-3 text-[13px] leading-5 text-muted-foreground">
                Only recipe text entered here is sent to USDA or a free AI model (which may log prompts). No profile, sleep, weight or heart data is sent.
              </p>
              <textarea
                rows={3}
                value={pasteText}
                onChange={(event) => setPasteText(event.target.value)}
                placeholder="e.g. 100g rolled oats, 250g whole milk, 30g whey protein"
                aria-label="Paste recipe text"
                className="w-full rounded-[2px] border border-input bg-popover p-3 text-[14px] leading-6 text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none dark:bg-input/30"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={parsing || !pasteText.trim()}
                  onClick={handleParseText}
                >
                  {parsing ? "Splitting..." : "Split with free AI"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPicker((prev) => !prev)}
                >
                  {showPicker ? "Hide food picker" : "Add ingredient by hand"}
                </Button>
              </div>

              {parseMessage && (
                <div
                  role="status"
                  className="mt-3 border border-destructive/50 p-3 text-[13px] leading-5"
                >
                  {parseMessage}
                </div>
              )}

              {parsedRows.length > 0 && (
                <div className="mt-4 border border-rule p-4">
                  <h3 className="signal-label mb-3 text-foreground">
                    Confirm matches ({parsedRows.filter((r) => !r.confirmed).length} remaining)
                  </h3>
                  <div className="space-y-4">
                    {parsedRows.map((row) => (
                      <div
                        key={row.key}
                        className="border-t border-border pt-3 first:border-t-0 first:pt-0"
                      >
                        <div className="flex flex-col gap-2 @xl/main:flex-row @xl/main:items-center @xl/main:justify-between">
                          <span className="text-[14px] font-medium">
                            {row.label}
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              step="any"
                              aria-label={`Grams for ${row.label}`}
                              value={row.gramsInput}
                              onChange={(event) => {
                                const raw = event.target.value;
                                const next = Number(raw);
                                setParsedRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key
                                      ? {
                                          ...r,
                                          gramsInput: raw,
                                          grams:
                                            raw.trim() && Number.isFinite(next)
                                              ? next
                                              : r.grams,
                                        }
                                      : r,
                                  ),
                                );
                              }}
                              className={`${CONTROL_BASE} data w-24`}
                            />
                            <span className="data text-[12px] text-muted-foreground">
                              G
                            </span>
                            {row.confirmed && (
                              <span className="inverted data px-2 py-0.5 text-[11px]">
                                ADDED
                              </span>
                            )}
                          </div>
                        </div>
                        {row.error && (
                          <p className="mt-1.5 text-[13px] text-destructive">
                            {row.error}
                          </p>
                        )}
                        {!row.confirmed && (
                          <div className="mt-2 space-y-1.5">
                            {row.resolving ? (
                              <p className="data text-[12px] text-muted-foreground">
                                Looking up USDA matches...
                              </p>
                            ) : (
                              <>
                                {row.candidates.map((cand) => (
                                  <div
                                    key={cand.fdcId}
                                    className="flex flex-col gap-2 border border-border px-2.5 py-2 @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                                  >
                                    <div className="min-w-0 @xl/main:flex-1">
                                      <p className="truncate text-[13px]">
                                        {cand.name}
                                      </p>
                                      <p className="data text-[11px] text-muted-foreground">
                                        {formatNutrientAmount(cand.per100g.kcal, "kcal/100g", 0)}
                                        {cand.dataType ? ` · ${cand.dataType}` : ""}
                                      </p>
                                    </div>
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      className="shrink-0 self-start @xl/main:self-auto"
                                      onClick={() =>
                                        confirmParsedCandidate(row.key, cand.fdcId)
                                      }
                                    >
                                      Confirm match
                                    </Button>
                                  </div>
                                ))}
                                <div className="flex flex-wrap gap-2 pt-1">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => estimateParsedRow(row.key)}
                                  >
                                    Estimate with AI (EST)
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    onClick={() => {
                                      setAddGrams(String(row.grams));
                                      setShowPicker(true);
                                    }}
                                  >
                                    Search / enter manually
                                  </Button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {showPicker && (
              <section className="border-t border-rule pt-6">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
                    Add ingredient
                  </h2>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="add-ingredient-grams"
                      className="signal-label"
                    >
                      Grams
                    </label>
                    <input
                      id="add-ingredient-grams"
                      type="number"
                      min={1}
                      step="any"
                      value={addGrams}
                      onChange={(event) => setAddGrams(event.target.value)}
                      className={`${CONTROL_BASE} data w-24`}
                    />
                  </div>
                </div>
                <FoodPicker
                  submitLabel="Add to recipe"
                  onSelect={handleSelectManualIngredient}
                />
              </section>
            )}

            <section className="border-t border-rule pt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="signal-label text-foreground">
                  Ingredients / {String(ingredients.length).padStart(2, "0")}
                </h2>
                {!showPicker && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowPicker(true)}
                  >
                    + Add ingredient
                  </Button>
                )}
              </div>
              {ingredients.length === 0 ? (
                <div className="border border-rule p-5 text-[14px] text-muted-foreground">
                  No ingredients added yet. Paste a recipe above or add ingredients by hand.
                </div>
              ) : (
                <div className="border-t border-rule">
                  {ingredients.map((item) => {
                    const scaled = scaleNutrients(
                      item.food.per100g,
                      item.grams / 100,
                    );
                    const complete = isCompleteNutrients(item.food.per100g);
                    return (
                      <div
                        key={item.key}
                        className="flex flex-col gap-3 border-b border-border py-3 @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                      >
                        <div className="min-w-0 @xl/main:flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[14px] font-medium">
                              {item.label}
                            </span>
                            <FoodSourceTag source={item.food.source} />
                            {!complete && (
                              <span className="data text-[10px] text-muted-foreground uppercase">
                                INCOMPLETE
                              </span>
                            )}
                          </div>
                          <p className="data mt-1 text-[12px] text-muted-foreground">
                            {formatNutrientAmount(scaled.kcal, "kcal", 0)} · P{" "}
                            {formatNutrientAmount(scaled.protein, "g")} · C{" "}
                            {formatNutrientAmount(scaled.carbs, "g")} · F{" "}
                            {formatNutrientAmount(scaled.fat, "g")}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 @xl/main:justify-end">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              step="any"
                              aria-label={`Grams for ${item.label}`}
                              value={item.gramsInput}
                              onChange={(event) => {
                                const raw = event.target.value;
                                const next = Number(raw);
                                setIngredients((prev) =>
                                  prev.map((entry) =>
                                    entry.key === item.key
                                      ? {
                                          ...entry,
                                          gramsInput: raw,
                                          grams:
                                            raw.trim() && Number.isFinite(next)
                                              ? next
                                              : 0,
                                        }
                                      : entry,
                                  ),
                                );
                              }}
                              className={`${CONTROL_BASE} data w-24`}
                            />
                            <span className="data text-[12px] text-muted-foreground">
                              G
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setIngredients((prev) =>
                                prev.filter((entry) => entry.key !== item.key),
                              )
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </form>
        </div>

        <aside className="border-t border-rule px-3 py-6 @3xl/main:border-t-0 @3xl/main:border-l @3xl/main:px-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div role="radiogroup" aria-label="Nutrition scope" className="flex border border-rule">
              {(
                [
                  { id: "serving", label: "Per serving" },
                  { id: "total", label: "Total" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={viewMode === opt.id}
                  onClick={() => setViewMode(opt.id)}
                  className={`data h-8 px-2.5 text-[11px] uppercase ${
                    viewMode === opt.id
                      ? "inverted"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <NutrientTable
            title={
              viewMode === "serving"
                ? `1/${validServings} SERVING`
                : `WHOLE RECIPE (${validServings} SRV)`
            }
            nutrients={displayedNutrients}
            hasEstimate={hasEstimate}
          />
        </aside>
      </div>
    </div>
  );
}
