import { cn } from "@/lib/utils";

type TickBarProps = {
  value: number;
  max: number;
  ticks?: number;
  label: string;
  readout?: string;
  className?: string;
};

export function TickBar({
  value,
  max,
  ticks = 24,
  label,
  readout,
  className,
}: TickBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);
  const filled = Math.round((percent / 100) * ticks);

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        className="flex h-3 min-w-16 flex-1 items-stretch justify-between"
      >
        {Array.from({ length: ticks }, (_, index) => (
          <span
            key={index}
            className={cn(
              "w-px",
              index < filled ? "bg-current" : "bg-rule",
            )}
          />
        ))}
      </div>
      {readout && (
        <span className="data min-w-16 shrink-0 whitespace-nowrap text-right text-[11px] opacity-70">
          {readout}
        </span>
      )}
    </div>
  );
}
