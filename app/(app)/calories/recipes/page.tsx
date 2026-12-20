"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  EmptyState,
  PageHeader,
  ROW_MUTED,
  TABLE,
  TABLE_HEAD,
  TABLE_ROW,
} from "@/components/datamatics";
import { Button } from "@/components/ui/button";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { formatNutrientAmount } from "@/lib/nutrients";

export default function RecipesPage() {
  const router = useRouter();
  const [includeArchived, setIncludeArchived] = useState(false);
  const recipes = useQuery(api.recipes.list, { includeArchived });
  const createRecipe = useMutation(api.recipes.create);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newServings, setNewServings] = useState("2");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmed = newName.trim();
    const servings = Number(newServings);
    if (!trimmed) {
      setError("Enter a recipe name");
      return;
    }
    if (!Number.isFinite(servings) || servings <= 0) {
      setError("Servings must be greater than 0");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createRecipe({
        name: trimmed,
        servings,
        ingredients: [],
      });
      router.push(`/calories/recipes/${created._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create recipe");
    } finally {
      setSubmitting(false);
    }
  }

  const tabs = [
    { href: "/calories", label: "Day", active: false },
    { href: "/calories/recipes", label: "Recipes", active: true },
  ];

  return (
    <div className="pb-12">
      <PageHeader
        title="Recipes"
        meta={
          recipes
            ? `${String(recipes.length).padStart(2, "0")} RECIPES`
            : undefined
        }
        tabs={tabs}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIncludeArchived((prev) => !prev)}
            >
              {includeArchived ? "Hide archived" : "Show archived"}
            </Button>
            <Button type="button" onClick={() => setCreating((prev) => !prev)}>
              {creating ? "Cancel" : "New recipe"}
            </Button>
          </div>
        }
      />

      {creating && (
        <section className="border-b border-rule px-3 py-6 @3xl/main:px-6">
          <form
            onSubmit={handleCreate}
            className="@container/fields grid max-w-2xl gap-4 @xl/fields:grid-cols-[minmax(0,1fr)_120px_auto] @xl/fields:items-end"
          >
            <div>
              <label htmlFor="new-recipe-name" className="signal-label mb-2 block">
                Recipe name
              </label>
              <input
                id="new-recipe-name"
                type="text"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="e.g. Overnight protein oats"
                className={CONTROL_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="new-recipe-servings"
                className="signal-label mb-2 block"
              >
                Servings
              </label>
              <input
                id="new-recipe-servings"
                type="number"
                min={0.25}
                step="any"
                value={newServings}
                onChange={(event) => setNewServings(event.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create and open"}
            </Button>
          </form>
          {error && <p className="mt-2 text-[13px] text-destructive">{error}</p>}
        </section>
      )}

      <section className="pt-4">
        {recipes === undefined ? (
          <div className="space-y-px px-3 pt-4 @3xl/main:px-6">
            {[0, 1, 2].map((row) => (
              <div key={row} className="h-10 animate-pulse bg-muted" />
            ))}
          </div>
        ) : recipes.length === 0 ? (
          <div className="px-3 pt-6 @3xl/main:px-6">
            <EmptyState
              title="No recipes yet"
              body="Build a recipe from USDA foods, free AI ingredient parsing, or manual entries. Per-serving nutrition updates automatically."
              action={
                <Button type="button" onClick={() => setCreating(true)}>
                  Create first recipe
                </Button>
              }
            />
          </div>
        ) : (
          <div className={TABLE}>
            <div
              className={`${TABLE_HEAD} grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 @xl/main:grid-cols-[minmax(0,1fr)_90px_110px_110px] @xl/main:gap-4`}
            >
              <span>Recipe</span>
              <span className="hidden @xl/main:block">Servings</span>
              <span className="text-right">Kcal / srv</span>
              <span className="text-right">Protein / srv</span>
            </div>
            {recipes.map((recipe) => (
              <Link
                key={recipe._id}
                href={`/calories/recipes/${recipe._id}`}
                data-row=""
                className={`${TABLE_ROW} grid h-11 grid-cols-[minmax(0,1fr)_auto_auto] gap-3 @xl/main:h-10 @xl/main:grid-cols-[minmax(0,1fr)_90px_110px_110px] @xl/main:gap-4`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`truncate text-[14px] ${
                      recipe.archived ? ROW_MUTED : ""
                    }`}
                  >
                    {recipe.name}
                  </span>
                  {recipe.hasEstimate && (
                    <span className="data border border-rule px-1 py-0.5 text-[10px] uppercase">
                      EST
                    </span>
                  )}
                  {!recipe.isComplete && (
                    <span className={`data text-[10px] uppercase ${ROW_MUTED}`}>
                      INCOMPLETE
                    </span>
                  )}
                  {recipe.archived && (
                    <span className={`data text-[10px] uppercase ${ROW_MUTED}`}>
                      ARCHIVED
                    </span>
                  )}
                </div>
                <span className={`data hidden text-[12px] @xl/main:block ${ROW_MUTED}`}>
                  {recipe.servings}
                </span>
                <span className="data text-right text-[12px]">
                  {formatNutrientAmount(recipe.perServingNutrients.kcal, "kcal", 0)}
                </span>
                <span className={`data text-right text-[12px] ${ROW_MUTED}`}>
                  {formatNutrientAmount(recipe.perServingNutrients.protein, "g")}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
