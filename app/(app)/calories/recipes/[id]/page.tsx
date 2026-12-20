"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { EmptyState, PageHeader } from "@/components/datamatics";
import { RecipeBuilder } from "@/components/calories/recipe-builder";

export default function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  const recipeId = params?.id as Id<"recipes"> | undefined;
  const recipe = useQuery(
    api.recipes.get,
    recipeId ? { id: recipeId } : "skip",
  );

  if (!recipeId) {
    return (
      <div className="px-3 py-8 @3xl/main:px-6">
        <EmptyState
          title="Recipe not found"
          body="This recipe link is invalid."
          action={
            <Link
              href="/calories/recipes"
              className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
            >
              Back to recipes
            </Link>
          }
        />
      </div>
    );
  }

  if (recipe === undefined) {
    return (
      <div role="status" className="animate-pulse pb-12">
        <span className="sr-only">Loading recipe</span>
        <div className="px-3 pt-6 @3xl/main:px-6">
          <div className="h-12 w-64 rounded-[2px] bg-muted" />
          <div className="mt-8 h-64 w-full rounded-[2px] bg-muted" />
        </div>
      </div>
    );
  }

  if (recipe === null) {
    return (
      <div className="pb-12">
        <PageHeader
          title="Recipe"
          breadcrumb={{ href: "/calories/recipes", label: "Back to recipes" }}
        />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Recipe not found"
            body="It may have been deleted."
            action={
              <Link
                href="/calories/recipes"
                className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
              >
                Back to recipes
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return <RecipeBuilder key={recipe._id} recipe={recipe} />;
}
