import { cn } from "@/lib/utils";

export type HeatmapRow = {
  date: string;
  totalMl: number;
  count: number;
};

type HeatmapFigureProps = {
  rows: HeatmapRow[];
  className?: string;
};

/** A figure with a text summary, drawn from real rows only. */
export function HeatmapFigure({ rows, className }: HeatmapFigureProps) {
  if (rows.length === 0) {
    return (
      <figure aria-label="No water history" className={className}>
        <div className={cn("max-w-xl border border-rule", className)}>
          <div
            aria-hidden
            className="h-8 border-b border-rule opacity-60"
            style={{
              background:
                "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)",
            }}
          />
          <div className="p-6">
            <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
              No water history
            </h2>
            <p className="mt-2 max-w-[60ch] text-[14px] leading-6 text-muted-foreground">
              Add water entries to see the consistency heatmap.
            </p>
          </div>
        </div>
        <figcaption className="signal-label flex justify-between pt-2 text-[10px]">
          <span>Water · 0 DAYS</span>
          <span className="text-foreground">0 WITH ENTRIES</span>
        </figcaption>
      </figure>
    );
  }

  const daysWithEntries = rows.filter((row) => row.count > 0).length;

  return (
    <figure
      aria-label={`${daysWithEntries} of ${rows.length} days with water entries`}
      className={className}
    >
      <figcaption className="signal-label flex justify-between pt-2 text-[10px]">
        <span>Water · {String(rows.length)} DAYS</span>
        <span className="text-foreground">
          {String(daysWithEntries)} WITH ENTRIES
        </span>
      </figcaption>
      <div className="mt-2 flex flex-wrap gap-1">
        {rows.map((row) => (
          <span
            key={row.date}
            title={`${row.date}: ${row.count} glasses, ${row.totalMl} ml`}
            aria-label={`${row.date}: ${row.count} glasses`}
            className={cn("size-2", row.count > 0 ? "bg-current" : "bg-rule")}
          />
        ))}
      </div>
    </figure>
  );
}
