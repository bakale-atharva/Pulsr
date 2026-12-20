"use client";

import { useMemo, useRef, useState } from "react";
import { curveLinear } from "d3-shape";
import { useElementSize } from "@/components/charts/chart-parent-size";
import { Grid } from "@/components/charts/grid";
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
import { Line } from "@/components/charts/line";
import { LineChart } from "@/components/charts/line-chart";
import { ReferenceArea } from "@/components/charts/reference-area";
import { ChartTooltip } from "@/components/charts/tooltip";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { EmptyState } from "@/components/datamatics";
import {
  formatShortDate,
  localDateFromDate,
  parseLocalDate,
  weekdayShort,
} from "@/lib/dates";
import {
  STEP_TARGETS,
  TRAINING_EXERCISES,
  classifySteps,
} from "@/lib/training/plan";
import { repCeilingForType } from "@/lib/training/progression";
import type { SessionDisplayStatus } from "@/lib/training/schedule";
import { toWeeks } from "@/lib/water-history";

export type ConsistencyDay = {
  date: string;
  planDay: number | null;
  paused: boolean;
  displayStatus: SessionDisplayStatus;
  level: number;
};

export type VitalsRow = {
  date: string;
  steps?: number;
  avgHr?: number;
};

export type BodyWeightRow = {
  date: string;
  kg: number;
  bodyFatPct?: number;
};

export type ExerciseRepsPoint = {
  date: string;
  totalReps: number;
  bestReps: number;
  setsCount: number;
  maxWeightKg: number | null;
  variation: string;
};

function chartDate(date: string): Date {
  const { year, month, day } = parseLocalDate(date);
  return new Date(year, month - 1, day);
}

/* -------------------------------------------------------------------------- */
/* Consistency Heatmap                                                        */
/* -------------------------------------------------------------------------- */

const AXIS_WIDTH = 40;
const HEATMAP_MARGIN = { top: 24, right: 0, bottom: 0, left: AXIS_WIDTH };
const MIN_CELL = 20;
const MAX_CELL = 30;
const GAP = 3;
const TOOLTIP_WIDTH = 184;
const TOOLTIP_HEIGHT = 58;

const STATUS_DISPLAY: Record<SessionDisplayStatus, string> = {
  done: "DONE",
  in_progress: "IN PROGRESS",
  rest: "REST",
  planned: "PLANNED",
  missed: "MISSED",
};

function toConsistencyColumns(weeks: ConsistencyDay[][]): HeatmapColumn[] {
  return weeks.map((week, bin) => {
    const bins = week.map((day, row) => ({
      bin: row,
      count: day.level,
      date: chartDate(day.date),
    }));
    return { bin, bins: [...bins.slice(-1), ...bins.slice(0, -1)] };
  });
}

function ConsistencyTooltip({
  byDate,
  cell,
  width,
}: {
  byDate: Map<string, ConsistencyDay>;
  cell: number;
  width: number;
}) {
  const { tooltipData } = useHeatmapInteraction();
  const day =
    tooltipData && byDate.get(localDateFromDate(tooltipData.date));
  if (!tooltipData || !day) return null;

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
        {day.planDay !== null ? ` · D${day.planDay}` : day.paused ? " · PAUSE" : ""}
      </div>
      <div className="font-medium">{STATUS_DISPLAY[day.displayStatus]}</div>
    </div>
  );
}

export function TrainingConsistencyHeatmap({
  days,
}: {
  days: ConsistencyDay[];
}) {
  const hasActivity = days.some(
    (d) => d.displayStatus === "done" || d.displayStatus === "in_progress",
  );
  if (!hasActivity) {
    return (
      <EmptyState
        title="No training consistency yet"
        body="Log a lift, cardio session, or mobility checklist to fill your consistency calendar."
      />
    );
  }
  return <ConsistencyCalendar days={days} />;
}

function ConsistencyCalendar({ days }: { days: ConsistencyDay[] }) {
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
  const columns = useMemo(() => toConsistencyColumns(visible), [visible]);
  const byDate = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days],
  );

  const shown = visible.flat();
  const doneCount = shown.filter((d) => d.displayStatus === "done").length;
  const missedCount = shown.filter((d) => d.displayStatus === "missed").length;

  return (
    <figure
      ref={ref}
      aria-label={`Training consistency over ${weekCount} weeks: ${doneCount} sessions done, ${missedCount} missed.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Training consistency · {weekCount} weeks
        </span>
        <span className="data text-[11px] text-muted-foreground">
          DONE {doneCount} · MISSED {missedCount}
        </span>
      </div>

      {width > 0 && (
        <div style={{ width: AXIS_WIDTH + cell * weekCount }}>
          <HeatmapInteractionProvider>
            <HeatmapInteractionBoundary>
              <div aria-hidden className="relative">
                <HeatmapChart
                  data={columns}
                  binSize={cell}
                  gap={GAP}
                  margin={HEATMAP_MARGIN}
                  weekStartDay={1}
                  animate={false}
                >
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
                <ConsistencyTooltip byDate={byDate} cell={cell} width={width} />
              </div>
              <figcaption
                className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
                style={{ paddingLeft: AXIS_WIDTH }}
              >
                <span className="data text-[12px] leading-5 text-muted-foreground">
                  <span className="text-foreground">{doneCount}</span> done ·{" "}
                  <span className="text-foreground">{missedCount}</span> missed
                </span>
                <HeatmapLegend
                  lessLabel="Missed"
                  moreLabel="Done"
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
        <caption>Training consistency</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Plan day</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {shown
            .filter(
              (d) =>
                d.displayStatus === "done" || d.displayStatus === "missed",
            )
            .map((day) => (
              <tr key={day.date}>
                <th scope="row">{day.date}</th>
                <td>{day.planDay ?? "Paused"}</td>
                <td>{day.displayStatus}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Steps Chart                                                                */
/* -------------------------------------------------------------------------- */

export function StepsChart({ vitals }: { vitals: VitalsRow[] }) {
  const points = useMemo(
    () =>
      vitals
        .filter((v): v is VitalsRow & { steps: number } => v.steps != null)
        .map((v) => ({
          date: chartDate(v.date),
          dateStr: v.date,
          label: formatShortDate(v.date),
          steps: v.steps,
        })),
    [vitals],
  );

  if (points.length === 0) {
    return (
      <EmptyState
        title="No steps logged"
        body="Enter your daily step count above to plot your walking baseline against the 7,000–10,000 step target band."
      />
    );
  }

  const avg = Math.round(
    points.reduce((sum, p) => sum + p.steps, 0) / points.length,
  );
  const goodDays = points.filter((p) => p.steps >= STEP_TARGETS.good).length;

  return (
    <figure
      aria-label={`Daily steps across ${points.length} days, average ${avg} steps.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Daily steps · Target 7,000–10,000
        </span>
        <span className="data text-[11px] text-muted-foreground">
          AVG {avg.toLocaleString("en-US")} · {goodDays}/{points.length} AT 7K+
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <LineChart
          data={points}
          xDataKey="date"
          aspectRatio="2.4 / 1"
          margin={{ top: 16, right: 16, bottom: 32, left: 48 }}
          animationDuration={0}
          yDomainTween={false}
          className="min-h-[190px]"
        >
          <Grid
            horizontal
            vertical={false}
            numTicksRows={4}
            fadeHorizontal={false}
            strokeDasharray="2,4"
          />
          <ReferenceArea
            y1={STEP_TARGETS.good}
            y2={STEP_TARGETS.better}
            fadeEdges={false}
            stroke="var(--rule)"
            strokeStyle="dashed"
            fill="color-mix(in srgb, var(--foreground) 8%, transparent)"
          />
          <Line
            dataKey="steps"
            stroke="var(--foreground)"
            strokeWidth={2}
            curve={curveLinear}
            animate={false}
            fadeEdges={false}
            glow={false}
            showMarkers
            markers={{
              radius: 3,
              fill: "var(--foreground)",
              strokeWidth: 0,
              inactiveBlur: 0,
              enterBlur: 0,
              fadeOnHover: false,
            }}
          />
          <YAxis
            numTicks={4}
            formatLargeNumbers={false}
            formatValue={(v) => Math.round(v).toLocaleString("en-US")}
          />
          <XAxis numTicks={{ base: 3, sm: 5, md: 7 }} hoverEffect="none" />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const p = point as unknown as (typeof points)[number];
              const status = classifySteps(p.steps);
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(p.dateStr)} {p.label}
                  </div>
                  <div>{p.steps.toLocaleString("en-US")} STEPS</div>
                  <div className="opacity-70">{status.label.toUpperCase()}</div>
                </div>
              );
            }}
          />
        </LineChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <span className="data text-[12px] text-muted-foreground">
          Avg <span className="text-foreground">{avg.toLocaleString("en-US")}</span>{" "}
          steps · <span className="text-foreground">{goodDays}</span>/{points.length}{" "}
          days at 7,000+
        </span>
        <span className="data text-[11px] text-muted-foreground">
          DASHED BAND = 7,000–10,000 STEPS
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Daily steps</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Steps</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.dateStr}>
              <th scope="row">{p.dateStr}</th>
              <td>{p.steps}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Average Daily Heart Rate Trend Chart (NO cardio zone judgement)            */
/* -------------------------------------------------------------------------- */

export function HeartRateTrendChart({ vitals }: { vitals: VitalsRow[] }) {
  const points = useMemo(
    () =>
      vitals
        .filter((v): v is VitalsRow & { avgHr: number } => v.avgHr != null)
        .map((v) => ({
          date: chartDate(v.date),
          dateStr: v.date,
          label: formatShortDate(v.date),
          avgHr: v.avgHr,
        })),
    [vitals],
  );

  if (points.length === 0) {
    return (
      <EmptyState
        title="No daily heart rate logged"
        body="Average daily heart rate is plotted here as a trend only, separate from workout cardio zones."
      />
    );
  }

  const avg = Math.round(
    points.reduce((sum, p) => sum + p.avgHr, 0) / points.length,
  );
  const latest = points[points.length - 1];

  return (
    <figure
      aria-label={`Average daily heart rate trend across ${points.length} days, mean ${avg} bpm.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Daily average heart rate · Trend only
        </span>
        <span className="data text-[11px] text-muted-foreground">
          MEAN {avg} BPM · LATEST {latest.avgHr} BPM
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <LineChart
          data={points}
          xDataKey="date"
          aspectRatio="2.4 / 1"
          margin={{ top: 16, right: 16, bottom: 32, left: 44 }}
          animationDuration={0}
          yDomainTween={false}
          className="min-h-[190px]"
        >
          <Grid
            horizontal
            vertical={false}
            numTicksRows={4}
            fadeHorizontal={false}
            strokeDasharray="2,4"
          />
          <Line
            dataKey="avgHr"
            stroke="var(--foreground)"
            strokeWidth={2}
            curve={curveLinear}
            animate={false}
            fadeEdges={false}
            glow={false}
            showMarkers
            markers={{
              radius: 3,
              fill: "var(--foreground)",
              strokeWidth: 0,
              inactiveBlur: 0,
              enterBlur: 0,
              fadeOnHover: false,
            }}
          />
          <YAxis
            numTicks={4}
            formatLargeNumbers={false}
            formatValue={(v) => `${Math.round(v)}`}
          />
          <XAxis numTicks={{ base: 3, sm: 5, md: 7 }} hoverEffect="none" />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const p = point as unknown as (typeof points)[number];
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(p.dateStr)} {p.label}
                  </div>
                  <div>{p.avgHr} BPM AVG</div>
                </div>
              );
            }}
          />
        </LineChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <span className="data text-[12px] text-muted-foreground">
          Mean <span className="text-foreground">{avg}</span> bpm across{" "}
          {points.length} days
        </span>
        <span className="data text-[11px] text-muted-foreground">
          TREND ONLY · NOT JUDGED AGAINST CARDIO ZONES
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Daily average heart rate</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Average HR (bpm)</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.dateStr}>
              <th scope="row">{p.dateStr}</th>
              <td>{p.avgHr} bpm</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Body Weight Chart                                                          */
/* -------------------------------------------------------------------------- */

export function BodyWeightChart({ weights }: { weights: BodyWeightRow[] }) {
  const points = useMemo(
    () =>
      weights.map((w) => ({
        date: chartDate(w.date),
        dateStr: w.date,
        label: formatShortDate(w.date),
        kg: w.kg,
        bodyFatPct: w.bodyFatPct,
      })),
    [weights],
  );

  if (points.length === 0) {
    return (
      <EmptyState
        title="No body weight entries"
        body="Log your weight in the vitals form above to track your lean-gain trend over time."
      />
    );
  }

  const first = points[0];
  const latest = points[points.length - 1];
  const delta = Math.round((latest.kg - first.kg) * 10) / 10;
  const deltaLabel =
    delta > 0 ? `+${delta.toFixed(1)}` : delta < 0 ? delta.toFixed(1) : "0.0";

  return (
    <figure
      aria-label={`Body weight across ${points.length} entries, latest ${latest.kg} kg.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">Body weight (kg)</span>
        <span className="data text-[11px] text-muted-foreground">
          LATEST {latest.kg.toFixed(1)} KG · CHANGE {deltaLabel} KG
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <LineChart
          data={points}
          xDataKey="date"
          aspectRatio="2.4 / 1"
          margin={{ top: 16, right: 16, bottom: 32, left: 48 }}
          animationDuration={0}
          yDomainTween={false}
          className="min-h-[190px]"
        >
          <Grid
            horizontal
            vertical={false}
            numTicksRows={4}
            fadeHorizontal={false}
            strokeDasharray="2,4"
          />
          <Line
            dataKey="kg"
            stroke="var(--foreground)"
            strokeWidth={2}
            curve={curveLinear}
            animate={false}
            fadeEdges={false}
            glow={false}
            showMarkers
            markers={{
              radius: 3,
              fill: "var(--foreground)",
              strokeWidth: 0,
              inactiveBlur: 0,
              enterBlur: 0,
              fadeOnHover: false,
            }}
          />
          <YAxis
            numTicks={4}
            formatLargeNumbers={false}
            formatValue={(v) => v.toFixed(1)}
          />
          <XAxis numTicks={{ base: 3, sm: 5, md: 7 }} hoverEffect="none" />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const p = point as unknown as (typeof points)[number];
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(p.dateStr)} {p.label}
                  </div>
                  <div>{p.kg.toFixed(1)} KG</div>
                  {p.bodyFatPct !== undefined && (
                    <div className="opacity-70">{p.bodyFatPct}% BODY FAT</div>
                  )}
                </div>
              );
            }}
          />
        </LineChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <span className="data text-[12px] text-muted-foreground">
          Latest <span className="text-foreground">{latest.kg.toFixed(1)} kg</span>{" "}
          ({deltaLabel} kg across {points.length} entries)
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Body weight</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Weight (kg)</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.dateStr}>
              <th scope="row">{p.dateStr}</th>
              <td>{p.kg} kg</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Reps Per Exercise Chart                                                    */
/* -------------------------------------------------------------------------- */

const UNIQUE_EXERCISES = (() => {
  const seen = new Set<string>();
  const out: Array<{
    id: string;
    label: string;
    type: (typeof TRAINING_EXERCISES)[number]["type"];
  }> = [];
  for (const ex of TRAINING_EXERCISES) {
    if (seen.has(ex.id)) continue;
    seen.add(ex.id);
    out.push({
      id: ex.id,
      label: `${ex.muscle} — ${ex.variations[0].label}`,
      type: ex.type,
    });
  }
  return out;
})();

export function ExerciseRepsChart({
  exerciseSeries,
}: {
  exerciseSeries: Record<string, ExerciseRepsPoint[]>;
}) {
  const firstWithData = useMemo(() => {
    const withData = UNIQUE_EXERCISES.find(
      (ex) => (exerciseSeries[ex.id]?.length ?? 0) > 0,
    );
    return withData?.id ?? UNIQUE_EXERCISES[0].id;
  }, [exerciseSeries]);

  const [selectedId, setSelectedId] = useState<string>(firstWithData);
  const activeId = exerciseSeries[selectedId]?.length
    ? selectedId
    : firstWithData;
  const activeMeta =
    UNIQUE_EXERCISES.find((e) => e.id === activeId) ?? UNIQUE_EXERCISES[0];
  const rawPoints = exerciseSeries[activeId] ?? [];

  const points = useMemo(
    () =>
      rawPoints.map((pt) => ({
        date: chartDate(pt.date),
        dateStr: pt.date,
        label: formatShortDate(pt.date),
        bestReps: pt.bestReps,
        totalReps: pt.totalReps,
        setsCount: pt.setsCount,
        maxWeightKg: pt.maxWeightKg,
        variation: pt.variation,
      })),
    [rawPoints],
  );

  const ceiling = repCeilingForType(activeMeta.type);
  const minRange = activeMeta.type === "compound" ? 5 : 8;

  return (
    <figure
      aria-label={`Reps progression for ${activeMeta.label}.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="signal-label text-foreground">
          Reps per exercise · Target {minRange}–{ceiling}
        </span>
        <select
          aria-label="Choose exercise"
          value={activeId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="h-8 max-w-full rounded-[2px] border border-input bg-popover px-2.5 text-[13px] text-foreground focus:border-ring focus:outline-none dark:bg-input/30"
        >
          {UNIQUE_EXERCISES.map((ex) => {
            const count = exerciseSeries[ex.id]?.length ?? 0;
            return (
              <option key={ex.id} value={ex.id}>
                {ex.label}
                {count > 0 ? ` (${count})` : ""}
              </option>
            );
          })}
        </select>
      </div>

      {points.length === 0 ? (
        <EmptyState
          title="No sets logged for this exercise"
          body="Log work sets on a lifting day to track your reps, weight, and variation progress over time."
        />
      ) : (
        <>
          <div aria-hidden className="min-w-0">
            <LineChart
              data={points}
              xDataKey="date"
              aspectRatio="2.4 / 1"
              margin={{ top: 16, right: 16, bottom: 32, left: 44 }}
              animationDuration={0}
              yDomainTween={false}
              className="min-h-[190px]"
            >
              <Grid
                horizontal
                vertical={false}
                numTicksRows={4}
                fadeHorizontal={false}
                strokeDasharray="2,4"
              />
              <ReferenceArea
                y1={minRange}
                y2={ceiling}
                fadeEdges={false}
                stroke="var(--rule)"
                strokeStyle="dashed"
                fill="color-mix(in srgb, var(--foreground) 8%, transparent)"
              />
              <Line
                dataKey="bestReps"
                stroke="var(--foreground)"
                strokeWidth={2}
                curve={curveLinear}
                animate={false}
                fadeEdges={false}
                glow={false}
                showMarkers
                markers={{
              radius: 3,
              fill: "var(--foreground)",
              strokeWidth: 0,
              inactiveBlur: 0,
              enterBlur: 0,
              fadeOnHover: false,
            }}
              />
              <YAxis
                numTicks={4}
                formatLargeNumbers={false}
                formatValue={(v) => `${Math.round(v)}`}
              />
              <XAxis numTicks={{ base: 3, sm: 5, md: 7 }} hoverEffect="none" />
              <ChartTooltip
                showCrosshair={false}
                showDots={false}
                showDatePill={false}
                damping={0}
                content={({ point }) => {
                  const p = point as unknown as (typeof points)[number];
                  return (
                    <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                      <div className="font-medium">
                        {weekdayShort(p.dateStr)} {p.label}
                      </div>
                      <div>
                        BEST {p.bestReps} REPS · TOTAL {p.totalReps} ({p.setsCount} SETS)
                      </div>
                      <div>
                        {p.variation}
                        {p.maxWeightKg !== null ? ` · ${p.maxWeightKg} KG` : ""}
                      </div>
                    </div>
                  );
                }}
              />
            </LineChart>
          </div>

          <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <span className="data text-[12px] text-muted-foreground">
              Latest best:{" "}
              <span className="text-foreground">
                {points[points.length - 1].bestReps} reps
              </span>{" "}
              ({points[points.length - 1].totalReps} total across{" "}
              {points[points.length - 1].setsCount} sets)
            </span>
            <span className="data text-[11px] text-muted-foreground">
              DASHED BAND = {minRange}–{ceiling} REPS
            </span>
          </figcaption>

          <table className="sr-only">
            <caption>Reps per session for {activeMeta.label}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Best reps</th>
                <th scope="col">Total reps</th>
                <th scope="col">Variation</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.dateStr}>
                  <th scope="row">{p.dateStr}</th>
                  <td>{p.bestReps}</td>
                  <td>{p.totalReps}</td>
                  <td>{p.variation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </figure>
  );
}
