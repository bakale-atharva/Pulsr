"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { formatShortDate } from "@/lib/dates";
import { classifySteps } from "@/lib/training/plan";

type VitalsEntryPanelProps = {
  date: string;
  allowDateChange?: boolean;
  onDateChange?: (nextDate: string) => void;
};

type VitalsDraft = {
  date: string;
  steps?: string;
  avgHr?: string;
  weight?: string;
  bodyFat?: string;
};

export function VitalsEntryPanel({
  date,
  allowDateChange = false,
  onDateChange,
}: VitalsEntryPanelProps) {
  const dayVitals = useQuery(api.vitals.day, { date });
  const saveVitals = useMutation(api.vitals.saveDailyVitals);
  const logWeight = useMutation(api.vitals.logBodyWeight);

  const [draft, setDraft] = useState<VitalsDraft>({ date });
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeDraft = draft.date === date ? draft : { date };

  const stepsInput =
    activeDraft.steps ??
    (dayVitals?.vitals?.steps !== undefined
      ? String(dayVitals.vitals.steps)
      : "");
  const avgHrInput =
    activeDraft.avgHr ??
    (dayVitals?.vitals?.avgHr !== undefined
      ? String(dayVitals.vitals.avgHr)
      : "");
  const weightInput =
    activeDraft.weight ??
    (dayVitals?.weight?.kg !== undefined ? String(dayVitals.weight.kg) : "");
  const bodyFatInput =
    activeDraft.bodyFat ??
    (dayVitals?.weight?.bodyFatPct !== undefined
      ? String(dayVitals.weight.bodyFatPct)
      : "");

  const savedSteps = dayVitals?.vitals?.steps;
  const stepStatus = classifySteps(savedSteps);

  function updateField(field: keyof Omit<VitalsDraft, "date">, value: string) {
    setSavedNotice(null);
    setDraft((prev) => ({
      ...(prev.date === date ? prev : { date }),
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSavedNotice(null);

    const stepsRaw = stepsInput.trim();
    const hrRaw = avgHrInput.trim();
    const weightRaw = weightInput.trim();
    const bfRaw = bodyFatInput.trim();

    let nextSteps: number | null = null;
    if (stepsRaw !== "") {
      const n = Number(stepsRaw);
      if (!Number.isFinite(n) || n < 0 || n > 200_000) {
        setError("Steps must be between 0 and 200,000");
        return;
      }
      nextSteps = Math.round(n);
    }

    let nextHr: number | null = null;
    if (hrRaw !== "") {
      const n = Number(hrRaw);
      if (!Number.isFinite(n) || n < 25 || n > 240) {
        setError("Average daily heart rate must be between 25 and 240 bpm");
        return;
      }
      nextHr = Math.round(n);
    }

    let nextWeight: number | null = null;
    if (weightRaw !== "") {
      const n = Number(weightRaw);
      if (!Number.isFinite(n) || n <= 0 || n > 500) {
        setError("Body weight must be greater than 0 kg");
        return;
      }
      nextWeight = n;
    }

    let nextBf: number | undefined;
    if (bfRaw !== "") {
      const n = Number(bfRaw);
      if (!Number.isFinite(n) || n < 0 || n >= 100) {
        setError("Body fat must be between 0 and 100%");
        return;
      }
      nextBf = n;
    }

    setSaving(true);
    try {
      const ops: Promise<unknown>[] = [
        saveVitals({
          date,
          steps: nextSteps,
          avgHr: nextHr,
          source: "manual",
        }),
      ];
      if (nextWeight !== null) {
        ops.push(
          logWeight({
            date,
            kg: nextWeight,
            ...(nextBf === undefined ? {} : { bodyFatPct: nextBf }),
          }),
        );
      }
      await Promise.all(ops);
      setDraft({ date });
      setSavedNotice(`Saved for ${formatShortDate(date)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vitals");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="@container/vitals border border-rule p-4">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Daily vitals &amp; body weight
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
            Target 7,000–10,000 steps/day. Average daily heart rate is tracked as a trend, separate from workout cardio zones.
          </p>
        </div>
        <span className="data text-[11px] text-muted-foreground uppercase">
          {stepStatus.label}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 @xl/vitals:grid-cols-2 @3xl/vitals:grid-cols-4">
          {allowDateChange && onDateChange && (
            <div className="min-w-0">
              <label htmlFor="vitals-date" className="signal-label mb-2 block">
                Date
              </label>
              <input
                id="vitals-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setSavedNotice(null);
                  setDraft({ date: e.target.value });
                  onDateChange(e.target.value);
                }}
                className={`${CONTROL_CLASS} data`}
              />
            </div>
          )}

          <div className="min-w-0">
            <label htmlFor="vitals-steps" className="signal-label mb-2 block">
              Steps
            </label>
            <input
              id="vitals-steps"
              type="number"
              min={0}
              max={200000}
              step={1}
              inputMode="numeric"
              placeholder="e.g. 8500"
              value={stepsInput}
              onChange={(e) => updateField("steps", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="vitals-avghr" className="signal-label mb-2 block">
              Avg daily HR (bpm)
            </label>
            <input
              id="vitals-avghr"
              type="number"
              min={25}
              max={240}
              step={1}
              inputMode="numeric"
              placeholder="e.g. 68"
              value={avgHrInput}
              onChange={(e) => updateField("avgHr", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="vitals-weight" className="signal-label mb-2 block">
              Body weight (kg)
            </label>
            <input
              id="vitals-weight"
              type="number"
              min={1}
              max={500}
              step="0.1"
              inputMode="decimal"
              placeholder="e.g. 53.7"
              value={weightInput}
              onChange={(e) => updateField("weight", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="vitals-bf" className="signal-label mb-2 block">
              Body fat % (optional)
            </label>
            <input
              id="vitals-bf"
              type="number"
              min={0}
              max={99}
              step="0.1"
              inputMode="decimal"
              placeholder="e.g. 18"
              value={bodyFatInput}
              onChange={(e) => updateField("bodyFat", e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="min-h-5">
            {error ? (
              <p className="text-[13px] leading-5 text-destructive">{error}</p>
            ) : savedNotice ? (
              <p className="data text-[12px] text-muted-foreground">
                {savedNotice}
              </p>
            ) : (
              <p className="data text-[11px] text-muted-foreground">
                7,000 GOOD · 10,000 BETTER
              </p>
            )}
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save vitals"}
          </Button>
        </div>
      </form>
    </section>
  );
}
