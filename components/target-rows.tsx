import type { EnergyTargetRange, EnergyTargets } from "@/lib/health/energy";

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatTargetRange(range: EnergyTargetRange): string {
  return range.min === range.max
    ? formatNumber(range.min)
    : `${formatNumber(range.min)}–${formatNumber(range.max)}`;
}

const TARGET_ROWS: Array<{
  label: string;
  read: (targets: EnergyTargets) => { value: string; unit: string };
}> = [
  {
    label: "Training days",
    read: (targets) => ({
      value: formatTargetRange(targets.training),
      unit: "kcal",
    }),
  },
  {
    label: "Rest days",
    read: (targets) => ({
      value: formatTargetRange(targets.rest),
      unit: "kcal",
    }),
  },
  {
    label: "Protein",
    read: (targets) => ({
      value: formatNumber(targets.proteinG),
      unit: "g",
    }),
  },
];

export function TargetRows({
  targets,
  className = "",
}: {
  targets: EnergyTargets;
  className?: string;
}) {
  return (
    <div className={className}>
      <dl className="border-y border-rule">
        {TARGET_ROWS.map((row, index) => {
          const { value, unit } = row.read(targets);
          return (
            <div
              key={row.label}
              className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-3.5 @3xl/main:px-6 ${
                index < TARGET_ROWS.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <dt className="signal-label">{row.label}</dt>
              <dd className="data text-[22px] leading-none tracking-[-0.02em] @xl/main:text-[28px]">
                {value}{" "}
                <span className="signal-label align-baseline">{unit}</span>
              </dd>
            </div>
          );
        })}
      </dl>
      {targets.usingOverride && (
        <p className="px-3 pt-2 text-[13px] leading-5 text-muted-foreground @3xl/main:px-6">
          The calorie override applies to both training and rest days.
        </p>
      )}
    </div>
  );
}
