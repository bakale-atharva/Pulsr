import { cn } from "@/lib/utils";

export type SignalBandDay = {
  label?: string;
  input?: number[];
  output?: number[];
};

type SignalBandProps = {
  days?: SignalBandDay[];
  label?: string;
  className?: string;
};

const SLOTS = 48;

export function SignalBand({
  days = [],
  label = "No activity recorded in the last 7 days",
  className,
}: SignalBandProps) {
  const visibleDays = days.slice(0, 7);
  const slotCount = 7 * SLOTS;
  const inputBars: Array<{ index: number; count: number }> = [];
  const outputBars: Array<{ index: number; count: number }> = [];

  visibleDays.forEach((day, dayIndex) => {
    for (let slot = 0; slot < SLOTS; slot += 1) {
      const index = dayIndex * SLOTS + slot;
      const inputCount = day.input?.[slot] ?? 0;
      const outputCount = day.output?.[slot] ?? 0;
      if (inputCount > 0) inputBars.push({ index, count: inputCount });
      if (outputCount > 0) outputBars.push({ index, count: outputCount });
    }
  });

  const labels = visibleDays
    .map((day) => day.label)
    .filter((day): day is string => Boolean(day));

  return (
    <figure
      aria-label={label}
      className={cn(
        "px-3 @3xl/main:px-6",
        className,
      )}
    >
      <div className="relative h-16 overflow-hidden border-y border-rule">
        <div
          aria-hidden
          className="absolute inset-0 opacity-40"
          style={{
            background:
              "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)",
          }}
        />
        <svg
          aria-hidden
          viewBox={`0 0 ${slotCount} 100`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full text-foreground"
        >
          {inputBars.map((bar) => {
            const width = Math.min(1, 0.35 * bar.count);
            return (
              <rect
                key={`in-${bar.index}`}
                x={bar.index + (1 - width) / 2}
                y={25}
                width={width}
                height={75}
                fill="currentColor"
                opacity={0.55}
              />
            );
          })}
          {outputBars.map((bar) => {
            const width = Math.min(1, 0.35 * bar.count);
            return (
              <rect
                key={`out-${bar.index}`}
                x={bar.index + (1 - width) / 2}
                y={0}
                width={width}
                height={100}
                fill="currentColor"
              />
            );
          })}
        </svg>
      </div>
      {labels.length > 0 && (
        <figcaption className="signal-label flex justify-between pt-2 text-[10px]">
          {labels.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
          <span className="text-foreground">Now</span>
        </figcaption>
      )}
    </figure>
  );
}
