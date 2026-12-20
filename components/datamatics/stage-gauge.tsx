const STAGES = ["backlog", "unstarted", "started", "completed"] as const;

export type StageStatus =
  | "backlog"
  | "unstarted"
  | "started"
  | "completed"
  | "canceled";

const LABELS: Record<StageStatus, string> = {
  backlog: "Backlog",
  unstarted: "Not started",
  started: "In progress",
  completed: "Done",
  canceled: "Canceled",
};

export function StageGauge({ type }: { type: StageStatus }) {
  const index = STAGES.indexOf(type as (typeof STAGES)[number]);
  const filled = type === "completed" ? 5 : index + 1;
  const canceled = type === "canceled";
  const tint = `var(--state-${type})`;

  return (
    <span
      role="img"
      aria-label={LABELS[type]}
      className="inline-flex shrink-0 gap-[2px]"
    >
      {[0, 1, 2, 3, 4].map((cell) => (
        <span
          key={cell}
          className="h-[7px] w-[9px]"
          style={{
            background:
              canceled && cell === 0
                ? `repeating-linear-gradient(135deg, ${tint} 0 1px, transparent 1px 3px)`
                : cell < filled
                  ? tint
                  : "color-mix(in srgb, currentColor 16%, transparent)",
            boxShadow:
              canceled && cell === 0 ? `inset 0 0 0 1px ${tint}` : undefined,
          }}
        />
      ))}
    </span>
  );
}
