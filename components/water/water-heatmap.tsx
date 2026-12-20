"use client";

import { useMemo, useRef } from "react";
import {
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapXAxis,
  HeatmapYAxis,
  useHeatmapInteraction,
  type HeatmapColumn,
} from "@/components/charts/heatmap";
import { useElementSize } from "@/components/charts/chart-parent-size";
import { EmptyState } from "@/components/datamatics";
import {
  formatShortDate,
  localDateFromDate,
  parseLocalDate,
  weekdayShort,
} from "@/lib/dates";
import {
  toWeeks,
  waterLevel,
  type WaterDayTotal,
} from "@/lib/water-history";

const AXIS_WIDTH = 40;
const MARGIN = { top: 24, right: 0, bottom: 0, left: AXIS_WIDTH };
/** Cells grow to fit the panel between these sizes; weeks drop off below the minimum. */
const MIN_CELL = 20;
const MAX_CELL = 30;
const GAP = 3;

type WaterHeatmapProps = {
  /** Consecutive days from a Monday to today. */
  days: WaterDayTotal[];
  goalMl: number;
};

/** A day at local midnight, which is how the chart reads dates back. */
function chartDate(date: string): Date {
  const { year, month, day } = parseLocalDate(date);
  return new Date(year, month - 1, day);
}

function toColumns(weeks: WaterDayTotal[][], goalMl: number): HeatmapColumn[] {
  return weeks.map((week, bin) => {
    const bins = week.map((day, row) => ({
      bin: row,
      count: waterLevel(day.totalMl, goalMl),
      date: chartDate(day.date),
    }));
    // The chart takes Sunday first and moves it to the end for a Monday start.
    // Putting the last day first survives that in a part-finished week too.
    return { bin, bins: [...bins.slice(-1), ...bins.slice(0, -1)] };
  });
}

export function WaterHeatmap({ days, goalMl }: WaterHeatmapProps) {
  if (!days.some((day) => day.count > 0)) {
    return (
      <EmptyState
        title="No water history"
        body="Each day you log water fills a square here. A solid square means you met your goal."
      />
    );
  }
  return <WaterCalendar days={days} goalMl={goalMl} />;
}

const TOOLTIP_WIDTH = 168;
const TOOLTIP_HEIGHT = 58;

function DayTooltip({
  byDate,
  goalMl,
  cell,
  width,
}: {
  byDate: Map<string, WaterDayTotal>;
  goalMl: number;
  cell: number;
  /** Space the tooltip may use, in the chart's own pixels. */
  width: number;
}) {
  const { tooltipData } = useHeatmapInteraction();
  const day =
    tooltipData && byDate.get(localDateFromDate(tooltipData.date));
  if (!tooltipData || !day) return null;

  // Above the day, or below it in the top rows, so the day stays visible.
  const above = tooltipData.y - cell / 2 - TOOLTIP_HEIGHT - GAP;
  const top = above >= 0 ? above : tooltipData.y + cell / 2 + GAP * 2;
  const left = Math.min(
    Math.max(tooltipData.x - TOOLTIP_WIDTH / 2, 0),
    width - TOOLTIP_WIDTH,
  );

  return (
    <div
      className="inverted data pointer-events-none absolute z-10 px-3 py-2 text-[12px] leading-5 outline-3 outline-background"
      style={{ top, left, width: TOOLTIP_WIDTH, height: TOOLTIP_HEIGHT }}
    >
      <div>
        {weekdayShort(day.date)} {formatShortDate(day.date)}
      </div>
      <div className="font-medium">
        {day.totalMl > 0
          ? `${day.totalMl} ML · ${Math.floor((day.totalMl / goalMl) * 100)}%`
          : "NOTHING LOGGED"}
      </div>
    </div>
  );
}

function WaterCalendar({ days, goalMl }: WaterHeatmapProps) {
  const ref = useRef<HTMLElement>(null);
  const { width } = useElementSize(ref);

  const weeks = useMemo(() => toWeeks(days), [days]);
  const plotWidth = Math.max(width - AXIS_WIDTH, 0);
  const weekCount = Math.min(
    weeks.length,
    Math.max(Math.floor(plotWidth / MIN_CELL), 1),
  );
  const cell = Math.min(MAX_CELL, Math.floor(plotWidth / weekCount));

  const visible = useMemo(() => weeks.slice(-weekCount), [weeks, weekCount]);
  const columns = useMemo(() => toColumns(visible, goalMl), [visible, goalMl]);
  const byDate = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days],
  );

  const shown = visible.flat();
  const logged = shown.filter((day) => day.count > 0).length;
  const met = shown.filter((day) => waterLevel(day.totalMl, goalMl) === 4).length;

  return (
    <figure
      ref={ref}
      aria-label={`Water over the last ${weekCount} weeks: goal met on ${met} days, water logged on ${logged}.`}
      className="min-w-0"
    >
      {width > 0 && (
        <div style={{ width: AXIS_WIDTH + cell * weekCount }}>
          <HeatmapInteractionProvider>
            <HeatmapInteractionBoundary>
              <div aria-hidden className="relative">
                <HeatmapChart
                  data={columns}
                  binSize={cell}
                  gap={GAP}
                  margin={MARGIN}
                  weekStartDay={1}
                  animate={false}
                >
                  {/* Dimming the other days on hover would change what they say. */}
                  <HeatmapCells
                    cornerRadius={0}
                    hideGhostCells={false}
                    inactiveOpacity={1}
                    activeScale={1.2}
                  />
                  <HeatmapXAxis className="signal-label text-[11px]" />
                  <HeatmapYAxis
                    tickFilter="even"
                    className="signal-label text-[10px] tracking-[0.08em]"
                  />
                </HeatmapChart>
                <DayTooltip
                  byDate={byDate}
                  goalMl={goalMl}
                  cell={cell}
                  width={width}
                />
              </div>
              <figcaption
                className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
                style={{ paddingLeft: AXIS_WIDTH }}
              >
                <span className="data text-[12px] leading-5 text-muted-foreground">
                  <span className="text-foreground">{met}</span> at goal ·{" "}
                  <span className="text-foreground">{logged}</span> logged ·{" "}
                  {weekCount} weeks
                </span>
                <HeatmapLegend
                  lessLabel="None"
                  moreLabel="Goal"
                  cellSize={12}
                  gap={GAP}
                  cornerRadius={0}
                  interactive={false}
                  className="w-auto gap-2"
                  labelClassName="signal-label text-[10px]"
                />
              </figcaption>
            </HeatmapInteractionBoundary>
          </HeatmapInteractionProvider>
        </div>
      )}
      <table className="sr-only">
        <caption>Water by day</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Total</th>
            <th scope="col">Goal</th>
          </tr>
        </thead>
        <tbody>
          {shown
            .filter((day) => day.count > 0)
            .map((day) => (
              <tr key={day.date}>
                <th scope="row">{day.date}</th>
                <td>{day.totalMl} ml</td>
                <td>{day.totalMl >= goalMl ? "Met" : "Not met"}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}
