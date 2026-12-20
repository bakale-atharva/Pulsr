"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { Check } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { MOBILITY_MOVEMENTS } from "@/lib/training/plan";

function currentTimestamp(): number {
  return Date.now();
}

export function MobilityChecklist({
  date,
  completedIds,
  recommendedToday,
}: {
  date: string;
  completedIds: string[];
  recommendedToday: boolean;
}) {
  const toggleMobility = useMutation(api.training.toggleMobility);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const completedSet = new Set(completedIds);
  const doneCount = MOBILITY_MOVEMENTS.filter((m) => completedSet.has(m.id)).length;

  async function handleToggle(movementId: string) {
    setError(null);
    setPendingId(movementId);
    try {
      await toggleMobility({
        date,
        movementId,
        at: currentTimestamp(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update mobility checklist",
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="border border-rule">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-4 py-3">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Mobility (~10 min)
          </h2>
          <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
            {recommendedToday
              ? "Scheduled today (Days 1, 3, and 6). Move deliberately, never into joint pain."
              : "Optional today — scheduled on Days 1, 3, and 6."}
          </p>
        </div>
        <span className="data text-[12px] text-muted-foreground">
          {String(doneCount).padStart(2, "0")}/
          {String(MOBILITY_MOVEMENTS.length).padStart(2, "0")} DONE
        </span>
      </div>

      <div>
        {MOBILITY_MOVEMENTS.map((movement) => {
          const checked = completedSet.has(movement.id);
          const busy = pendingId === movement.id;
          return (
            <button
              key={movement.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              disabled={busy}
              onClick={() => handleToggle(movement.id)}
              className="group flex min-h-11 w-full items-start gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-tile focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"
            >
              <span
                aria-hidden
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center border ${
                  checked
                    ? "inverted border-foreground"
                    : "border-input text-transparent"
                }`}
              >
                <Check className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-[14px] leading-5 font-medium ${
                    checked
                      ? "text-muted-foreground line-through group-focus-visible:text-background"
                      : ""
                  }`}
                >
                  {movement.name}
                </span>
                <span className="data mt-1 block text-[11px] text-muted-foreground group-focus-visible:text-background">
                  {movement.dose}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="border-t border-border px-4 py-2 text-[13px] text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
