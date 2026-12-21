"use client";

import {
  NUTRIENT_KEYS,
  NUTRIENT_META,
  formatNutrientAmount,
  isCompleteNutrients,
  type NutrientKey,
  type Nutrients,
} from "@/lib/nutrients";

export type NutrientFormValues = Record<NutrientKey, string>;

export const CONTROL_BASE =
  "h-9 rounded-[2px] border border-input bg-popover px-3 text-[14px] text-foreground shadow-none placeholder:text-muted-foreground focus:border-ring focus:outline-none aria-invalid:border-destructive dark:bg-input/30";

export const CONTROL_CLASS = `${CONTROL_BASE} w-full`;

export function emptyNutrientFormValues(): NutrientFormValues {
  return {
    kcal: "",
    protein: "",
    carbs: "",
    fat: "",
    fibre: "",
    sugar: "",
    satFat: "",
    sodium: "",
    calcium: "",
    iron: "",
    potassium: "",
  };
}

export function nutrientFormValuesFromNutrients(
  nutrients: Nutrients,
): NutrientFormValues {
  const out = emptyNutrientFormValues();
  for (const key of NUTRIENT_KEYS) {
    const val = nutrients[key];
    out[key] = val === null ? "" : String(val);
  }
  return out;
}

export function parseNutrientFormValues(values: NutrientFormValues): {
  nutrients: Nutrients | null;
  errors: Partial<Record<NutrientKey, string>>;
} {
  const errors: Partial<Record<NutrientKey, string>> = {};
  const nutrients: Nutrients = {
    kcal: null,
    protein: null,
    carbs: null,
    fat: null,
    fibre: null,
    sugar: null,
    satFat: null,
    sodium: null,
    calcium: null,
    iron: null,
    potassium: null,
  };

  for (const key of NUTRIENT_KEYS) {
    const raw = values[key].trim();
    if (!raw) {
      nutrients[key] = null;
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      errors[key] = "Enter 0 or higher, or leave blank";
      continue;
    }
    nutrients[key] = num;
  }

  return {
    nutrients: Object.keys(errors).length === 0 ? nutrients : null,
    errors,
  };
}

export function NutrientFields({
  idPrefix,
  values,
  errors,
  onChange,
}: {
  idPrefix: string;
  values: NutrientFormValues;
  errors?: Partial<Record<NutrientKey, string>>;
  onChange: (key: NutrientKey, nextValue: string) => void;
}) {
  return (
    <div className="@container/nutrients">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 @xl/nutrients:grid-cols-3">
        {NUTRIENT_KEYS.map((key) => {
          const meta = NUTRIENT_META[key];
          const error = errors?.[key];
          const id = `${idPrefix}-${key}`;
          return (
            <div key={key} className="min-w-0">
              <label htmlFor={id} className="signal-label mb-1.5 block">
                {meta.label} ({meta.unit})
              </label>
              <input
                id={id}
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="incomplete"
                value={values[key]}
                aria-invalid={Boolean(error)}
                onChange={(event) => onChange(key, event.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
              {error && (
                <p className="mt-1 text-[12px] leading-4 text-destructive">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] leading-5 text-muted-foreground">
        Leave unknown nutrients blank so they stay marked incomplete instead of 0.
      </p>
    </div>
  );
}

export function NutrientTable({
  nutrients,
  hasEstimate = false,
  title,
}: {
  nutrients: Nutrients;
  hasEstimate?: boolean;
  title?: string;
}) {
  const complete = isCompleteNutrients(nutrients);

  return (
    <div>
      {(title || hasEstimate || !complete) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <span className="signal-label text-foreground">{title}</span>}
          <div className="flex items-center gap-2">
            {hasEstimate && (
              <span
                title="Includes AI-estimated values"
                className="data border border-rule px-1.5 py-0.5 text-[10px] tracking-[0.12em] uppercase"
              >
                EST
              </span>
            )}
            {!complete && (
              <span className="data border border-rule px-1.5 py-0.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                INCOMPLETE
              </span>
            )}
          </div>
        </div>
      )}
      <div className="border-t border-rule">
        {NUTRIENT_KEYS.map((key) => {
          const meta = NUTRIENT_META[key];
          const val = nutrients[key];
          const missing = val === null;
          return (
            <div
              key={key}
              className="flex h-9 items-center justify-between gap-3 border-b border-border text-[13px]"
            >
              <span className="text-muted-foreground">{meta.label}</span>
              <span
                className={`data text-[12px] ${
                  missing ? "text-muted-foreground" : "text-foreground"
                }`}
              >
                {formatNutrientAmount(val, meta.unit, meta.decimals)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
