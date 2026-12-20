"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { EmptyState } from "@/components/datamatics";
import { TargetRows } from "@/components/target-rows";
import { Button } from "@/components/ui/button";
import { todayIn } from "@/lib/dates";
import type { HeartRateZone } from "@/lib/health/heart-rate";
import {
  browserTimeZone,
  buildProfilePreview,
  defaultProfileForm,
  isValidTimeZone,
  parseProfileForm,
  type ProfileField,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from "@/lib/profile-form";

const CONTROL_CLASS =
  "h-9 w-full rounded-[2px] border border-input bg-popover px-3 text-[14px] text-foreground shadow-none placeholder:text-muted-foreground focus:border-ring focus:outline-none aria-invalid:border-destructive dark:bg-input/30";

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="signal-label mb-2 block">
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          className="mt-1.5 text-[13px] leading-5 text-destructive"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-5 border-b border-rule py-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)] @3xl/main:gap-10">
      <div>
        <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <p className="mt-1.5 max-w-[42ch] text-[14px] leading-6 text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="@container/fields min-w-0">{children}</div>
    </section>
  );
}

function ZoneTable({
  age,
  formula,
  zones,
}: {
  age: number;
  formula: "men" | "women";
  zones: HeartRateZone[];
}) {
  return (
    <div>
      <div className="signal-label flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-foreground">Heart-rate zones</span>
        <span>Age {age}</span>
        <span>{formula === "men" ? "Men's formula" : "Women's formula"}</span>
      </div>
      <div className="mt-2 border-y border-rule">
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-3 py-3 last:border-b-0 @3xl/main:px-6"
          >
            <div className="min-w-0">
              <p className="truncate text-[14px] leading-5">{zone.label}</p>
              <p className="signal-label mt-1">
                Day {zone.day} · {zone.percentMin}–{zone.percentMax}% max
              </p>
            </div>
            <p className="data text-[16px] leading-none whitespace-nowrap">
              {zone.minBpm}–{zone.maxBpm}{" "}
              <span className="signal-label">bpm</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileFormSkeleton() {
  return (
    <div role="status" className="animate-pulse">
      <span className="sr-only">Loading profile</span>
      {[0, 1, 2].map((section) => (
        <div
          key={section}
          aria-hidden
          className="grid gap-5 border-b border-rule py-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)] @3xl/main:gap-10"
        >
          <div className="space-y-3">
            <div className="h-4 w-28 rounded-[2px] bg-muted" />
            <div className="h-3 w-48 rounded-[2px] bg-muted" />
          </div>
          <div className="grid gap-x-4 gap-y-5 @xl/main:grid-cols-2">
            {[0, 1, 2, 3].map((field) => (
              <div key={field} className="space-y-2">
                <div className="h-2.5 w-20 rounded-[2px] bg-muted" />
                <div className="h-9 w-full rounded-[2px] bg-muted" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfileForm({
  initial,
  redirectOnSave = false,
}: {
  initial: ProfileFormValues | null;
  redirectOnSave?: boolean;
}) {
  const router = useRouter();
  const saveProfile = useMutation(api.profiles.save);
  const [values, setValues] = useState<ProfileFormValues>(() => {
    if (initial) return initial;
    const timeZone = browserTimeZone();
    return defaultProfileForm(todayIn(timeZone), timeZone);
  });
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const zoneForToday = isValidTimeZone(values.timeZone.trim())
    ? values.timeZone.trim()
    : browserTimeZone();
  const today = todayIn(zoneForToday);
  const preview = buildProfilePreview(values, today);

  function update<K extends ProfileField>(field: K, value: ProfileFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setSaved(false);
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setSubmitError(null);

    const parsed = parseProfileForm(values, today);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await saveProfile(parsed.profile);
      setSaved(true);
      if (redirectOnSave) {
        router.replace("/");
      }
    } catch {
      setSubmitError(
        "Couldn't save your profile. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} aria-busy={saving}>
      <FormSection
        title="Body"
        description="Your stats drive the calorie and heart-rate maths. Nothing is estimated or pre-filled for you."
      >
        <div className="grid gap-x-4 gap-y-5 @xl/fields:grid-cols-2 @3xl/fields:grid-cols-4">
          <Field id="profile-birthDate" label="Birth date" error={errors.birthDate}>
            <input
              id="profile-birthDate"
              name="birthDate"
              type="date"
              value={values.birthDate}
              onChange={(event) => update("birthDate", event.target.value)}
              aria-invalid={Boolean(errors.birthDate)}
              aria-describedby={describedBy("profile-birthDate", errors.birthDate)}
              className={CONTROL_CLASS}
            />
          </Field>

          <div className="min-w-0">
            <span id="profile-hrFormula-label" className="signal-label mb-2 block">
              Heart-rate formula
            </span>
            <div
              role="radiogroup"
              aria-labelledby="profile-hrFormula-label"
              aria-invalid={Boolean(errors.hrFormula)}
              aria-describedby={describedBy(
                "profile-hrFormula",
                errors.hrFormula,
                "hr-formula-hint",
              )}
              className="inline-flex border border-rule"
            >
              {(["men", "women"] as const).map((option) => {
                const selected = values.hrFormula === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => update("hrFormula", option)}
                    className={`data h-9 px-3 text-[11px] uppercase transition-colors ${
                      selected
                        ? "inverted"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {errors.hrFormula ? (
              <p
                id="profile-hrFormula-error"
                className="mt-1.5 text-[13px] leading-5 text-destructive"
              >
                {errors.hrFormula}
              </p>
            ) : (
              <p
                id="hr-formula-hint"
                className="mt-1.5 text-[13px] leading-5 text-muted-foreground"
              >
                Men uses 208 − 0.7 × age; women uses 206 − 0.88 × age.
              </p>
            )}
          </div>

          <Field
            id="profile-weightKg"
            label="Weight (kg)"
            error={errors.weightKg}
          >
            <input
              id="profile-weightKg"
              name="weightKg"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={values.weightKg}
              onChange={(event) => update("weightKg", event.target.value)}
              aria-invalid={Boolean(errors.weightKg)}
              aria-describedby={describedBy("profile-weightKg", errors.weightKg)}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-bodyFatPct"
            label="Body fat (%)"
            error={errors.bodyFatPct}
          >
            <input
              id="profile-bodyFatPct"
              name="bodyFatPct"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={values.bodyFatPct}
              onChange={(event) => update("bodyFatPct", event.target.value)}
              aria-invalid={Boolean(errors.bodyFatPct)}
              aria-describedby={describedBy("profile-bodyFatPct", errors.bodyFatPct)}
              className={CONTROL_CLASS}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Plan"
        description="The surplus applies to the calorie targets. Leave the override blank to use them."
      >
        <div className="grid gap-x-4 gap-y-5 @xl/fields:grid-cols-2">
          <Field
            id="profile-planStartDate"
            label="Plan start date"
            error={errors.planStartDate}
          >
            <input
              id="profile-planStartDate"
              name="planStartDate"
              type="date"
              value={values.planStartDate}
              onChange={(event) => update("planStartDate", event.target.value)}
              aria-invalid={Boolean(errors.planStartDate)}
              aria-describedby={describedBy(
                "profile-planStartDate",
                errors.planStartDate,
              )}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-calorieOverride"
            label="Calorie override (optional)"
            error={errors.calorieOverride}
            hint="Leave blank to calculate from your stats."
          >
            <input
              id="profile-calorieOverride"
              name="calorieOverride"
              type="number"
              inputMode="decimal"
              step="10"
              value={values.calorieOverride}
              onChange={(event) => update("calorieOverride", event.target.value)}
              placeholder="Blank"
              aria-invalid={Boolean(errors.calorieOverride)}
              aria-describedby={describedBy(
                "profile-calorieOverride",
                errors.calorieOverride,
                "profile-calorieOverride-hint",
              )}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-surplusMin"
            label="Surplus min (kcal)"
            error={errors.surplusMin}
          >
            <input
              id="profile-surplusMin"
              name="surplusMin"
              type="number"
              inputMode="decimal"
              step="10"
              value={values.surplusMin}
              onChange={(event) => update("surplusMin", event.target.value)}
              aria-invalid={Boolean(errors.surplusMin)}
              aria-describedby={describedBy("profile-surplusMin", errors.surplusMin)}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-surplusMax"
            label="Surplus max (kcal)"
            error={errors.surplusMax}
          >
            <input
              id="profile-surplusMax"
              name="surplusMax"
              type="number"
              inputMode="decimal"
              step="10"
              value={values.surplusMax}
              onChange={(event) => update("surplusMax", event.target.value)}
              aria-invalid={Boolean(errors.surplusMax)}
              aria-describedby={describedBy("profile-surplusMax", errors.surplusMax)}
              className={CONTROL_CLASS}
            />
          </Field>

          <div className="@xl/fields:col-span-2">
            <Field
              id="profile-timeZone"
              label="Timezone"
              error={errors.timeZone}
              hint="IANA timezone name used to decide what today means."
            >
              <input
                id="profile-timeZone"
                name="timeZone"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={values.timeZone}
                onChange={(event) => update("timeZone", event.target.value)}
                placeholder="Europe/London"
                aria-invalid={Boolean(errors.timeZone)}
                aria-describedby={describedBy(
                  "profile-timeZone",
                  errors.timeZone,
                  "profile-timeZone-hint",
                )}
                className={`${CONTROL_CLASS} data`}
              />
            </Field>
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Water"
        description="Glass size sets each tap. The goal and limit count glasses per day."
      >
        <div className="grid gap-x-4 gap-y-5 @md/fields:grid-cols-3">
          <Field id="profile-glassMl" label="Glass size (ml)" error={errors.glassMl}>
            <input
              id="profile-glassMl"
              name="glassMl"
              type="number"
              inputMode="decimal"
              step="10"
              value={values.glassMl}
              onChange={(event) => update("glassMl", event.target.value)}
              aria-invalid={Boolean(errors.glassMl)}
              aria-describedby={describedBy("profile-glassMl", errors.glassMl)}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-waterGoal"
            label="Daily goal (glasses)"
            error={errors.waterGoal}
          >
            <input
              id="profile-waterGoal"
              name="waterGoal"
              type="number"
              inputMode="numeric"
              step="1"
              value={values.waterGoal}
              onChange={(event) => update("waterGoal", event.target.value)}
              aria-invalid={Boolean(errors.waterGoal)}
              aria-describedby={describedBy("profile-waterGoal", errors.waterGoal)}
              className={CONTROL_CLASS}
            />
          </Field>

          <Field
            id="profile-waterMax"
            label="Daily limit (glasses)"
            error={errors.waterMax}
          >
            <input
              id="profile-waterMax"
              name="waterMax"
              type="number"
              inputMode="numeric"
              step="1"
              value={values.waterMax}
              onChange={(event) => update("waterMax", event.target.value)}
              aria-invalid={Boolean(errors.waterMax)}
              aria-describedby={describedBy("profile-waterMax", errors.waterMax)}
              className={CONTROL_CLASS}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Targets"
        description="Live from the values above. Nothing is saved until you save the profile."
      >
        <div className="space-y-6 @3xl/fields:grid @3xl/fields:grid-cols-2 @3xl/fields:items-start @3xl/fields:gap-6 @3xl/fields:space-y-0">
          {preview.energy ? (
            <TargetRows targets={preview.energy} />
          ) : (
            <EmptyState
              title="Targets need your stats"
              body="Enter your weight, body fat and surplus to see calorie and protein targets. Nothing is estimated or filled in from anyone else's numbers."
            />
          )}

          {preview.zones && preview.age !== null ? (
            <ZoneTable
              age={preview.age}
              formula={values.hrFormula}
              zones={preview.zones}
            />
          ) : (
            <EmptyState
              title="Heart-rate zones need your birth date"
              body="Enter a valid birth date to see the cardio zones for your age. They update on your birthday."
            />
          )}
        </div>
      </FormSection>

      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 pt-6">
        {submitError && (
          <p
            role="alert"
            className="mr-auto max-w-[48ch] text-[13px] leading-5 text-destructive"
          >
            {submitError}
          </p>
        )}
        {saved && !submitError && (
          <p role="status" className="mr-auto text-[13px] leading-5 text-muted-foreground">
            Profile saved.
          </p>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
