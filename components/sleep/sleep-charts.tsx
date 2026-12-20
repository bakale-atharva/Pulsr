"use client";

import { useMemo } from "react";
import { curveLinear } from "d3-shape";
import type { Doc } from "@/convex/_generated/dataModel";
import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { Line } from "@/components/charts/line";
import { LineChart } from "@/components/charts/line-chart";
import { ReferenceArea } from "@/components/charts/reference-area";
import { ChartTooltip } from "@/components/charts/tooltip";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { EmptyState } from "@/components/datamatics";
import {
  addDays,
  eachDate,
  formatShortDate,
  parseLocalDate,
  weekdayShort,
} from "@/lib/dates";
import {
  computeAsleepMinutes,
  computeStagePercentages,
  formatBedtimeOffset,
  formatDurationMinutes,
  summarizeBedtimeRegularity,
} from "@/lib/health/sleep-reference";

function chartDate(date: string): Date {
  const { year, month, day } = parseLocalDate(date);
  return new Date(year, month - 1, day);
}

type StageTrendDatum = {
  date: string;
  label: string;
  hasNight: boolean;
  deepMin: number;
  remMin: number;
  lightMin: number;
  awakeMin: number;
  asleepMin: number;
  wakeups: number;
};

export function SleepStagesTrendChart({
  today,
  windowDays,
  nights,
}: {
  today: string;
  windowDays: 14 | 30;
  nights: Doc<"sleepNights">[];
}) {
  const startDate = addDays(today, -(windowDays - 1));
  const byDate = useMemo(
    () => new Map(nights.map((n) => [n.date, n])),
    [nights],
  );

  const data = useMemo<StageTrendDatum[]>(() => {
    return eachDate(startDate, today).map((date) => {
      const n = byDate.get(date);
      if (!n) {
        return {
          date,
          label: formatShortDate(date),
          hasNight: false,
          deepMin: 0,
          remMin: 0,
          lightMin: 0,
          awakeMin: 0,
          asleepMin: 0,
          wakeups: 0,
        };
      }
      return {
        date,
        label: formatShortDate(date),
        hasNight: true,
        deepMin: n.deepMin,
        remMin: n.remMin,
        lightMin: n.lightMin,
        awakeMin: n.awakeMin,
        asleepMin: computeAsleepMinutes(n),
        wakeups: n.wakeups,
      };
    });
  }, [startDate, today, byDate]);

  if (nights.length === 0) {
    return (
      <EmptyState
        title="No stage trend yet"
        body={`Log sleep nights within the last ${windowDays} days to chart your deep, REM, and light sleep stages.`}
      />
    );
  }

  const avgAsleep = Math.round(
    nights.reduce((sum, n) => sum + computeAsleepMinutes(n), 0) /
      nights.length,
  );

  return (
    <figure
      aria-label={`Sleep stages over the last ${windowDays} days across ${nights.length} logged nights, average ${formatDurationMinutes(avgAsleep)} asleep.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Sleep stages · Last {windowDays} nights
        </span>
        <span className="data text-[11px] text-muted-foreground">
          AVG {formatDurationMinutes(avgAsleep).toUpperCase()} · {nights.length}/
          {windowDays} NIGHTS
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <BarChart
          data={data}
          xDataKey="label"
          stacked
          aspectRatio="2.4 / 1"
          margin={{ top: 16, right: 12, bottom: 32, left: 44 }}
          barGap={0.25}
          animationDuration={0}
          yDomainTween={false}
          className="min-h-[200px]"
        >
          <Grid
            horizontal
            vertical={false}
            numTicksRows={4}
            fadeHorizontal={false}
            strokeDasharray="2,4"
          />
          <Bar
            dataKey="deepMin"
            fill="var(--chart-1)"
            stroke="var(--chart-1)"
            lineCap="butt"
            animate={false}
            fadedOpacity={0.35}
          />
          <Bar
            dataKey="remMin"
            fill="var(--chart-2)"
            stroke="var(--chart-2)"
            lineCap="butt"
            animate={false}
            fadedOpacity={0.35}
          />
          <Bar
            dataKey="lightMin"
            fill="var(--chart-3)"
            stroke="var(--chart-3)"
            lineCap="butt"
            animate={false}
            fadedOpacity={0.35}
          />
          <YAxis
            numTicks={4}
            formatLargeNumbers={false}
            formatValue={(val) => `${Math.round((val / 60) * 10) / 10}h`}
          />
          <BarXAxis maxLabels={{ base: 4, sm: 7, md: 10 }} />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const d = point as unknown as StageTrendDatum;
              if (!d.hasNight) {
                return (
                  <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                    <div className="font-medium">
                      {weekdayShort(d.date)} {d.label}
                    </div>
                    <div>NO NIGHT LOGGED</div>
                  </div>
                );
              }
              const pct = computeStagePercentages(d);
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(d.date)} {d.label} ·{" "}
                    {formatDurationMinutes(d.asleepMin).toUpperCase()} ASLEEP
                  </div>
                  <div>
                    DEEP {d.deepMin}M ({pct.deepPct ?? 0}%) · REM {d.remMin}M (
                    {pct.remPct ?? 0}%)
                  </div>
                  <div>
                    LIGHT {d.lightMin}M ({pct.lightPct ?? 0}%) · AWAKE{" "}
                    {d.awakeMin}M
                  </div>
                </div>
              );
            }}
          />
        </BarChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-4">
          <span className="data inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              aria-hidden
              className="size-[7px] shrink-0"
              style={{ background: "var(--chart-1)" }}
            />
            DEEP
          </span>
          <span className="data inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              aria-hidden
              className="size-[7px] shrink-0"
              style={{ background: "var(--chart-2)" }}
            />
            REM
          </span>
          <span className="data inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              aria-hidden
              className="size-[7px] shrink-0"
              style={{ background: "var(--chart-3)" }}
            />
            LIGHT
          </span>
        </div>
        <span className="data text-[11px] text-muted-foreground">
          STACKED TIME ASLEEP (EXCLUDES AWAKE)
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Sleep stages over the last {windowDays} nights</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Asleep</th>
            <th scope="col">Deep</th>
            <th scope="col">REM</th>
            <th scope="col">Light</th>
          </tr>
        </thead>
        <tbody>
          {nights.map((n) => (
            <tr key={n.date}>
              <th scope="row">{n.date}</th>
              <td>{formatDurationMinutes(computeAsleepMinutes(n))}</td>
              <td>{n.deepMin} min</td>
              <td>{n.remMin} min</td>
              <td>{n.lightMin} min</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function BedtimeRegularityChart({
  windowDays,
  nights,
  timeZone,
}: {
  windowDays: 14 | 30;
  nights: Doc<"sleepNights">[];
  timeZone: string;
}) {
  const regularity = useMemo(
    () =>
      summarizeBedtimeRegularity(
        nights.map((n) => ({ date: n.date, startAt: n.startAt })),
        timeZone,
      ),
    [nights, timeZone],
  );

  const points = useMemo(() => {
    if (!regularity) return [];
    return regularity.points.map((p) => ({
      date: chartDate(p.date),
      dateStr: p.date,
      label: formatShortDate(p.date),
      offsetMin: p.offsetMin,
      bedtime: p.bedtime,
    }));
  }, [regularity]);

  if (!regularity || points.length === 0) {
    return (
      <EmptyState
        title="No bedtime regularity yet"
        body={`Log sleep nights within the last ${windowDays} days to track your bedtime consistency across midnight.`}
      />
    );
  }

  return (
    <figure
      aria-label={`Bedtime regularity over ${regularity.count} nights, average ${regularity.avgBedtime}, spread plus or minus ${regularity.spreadStdDevMin} minutes.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Bedtime regularity · {windowDays} nights
        </span>
        <span className="data text-[11px] text-muted-foreground">
          AVG {regularity.avgBedtime} · ±{regularity.spreadStdDevMin} MIN
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <LineChart
          data={points}
          xDataKey="date"
          aspectRatio="2.4 / 1"
          margin={{ top: 16, right: 16, bottom: 32, left: 52 }}
          animationDuration={0}
          yDomainTween={false}
          className="min-h-[200px]"
        >
          <Grid
            horizontal
            vertical={false}
            numTicksRows={4}
            fadeHorizontal={false}
            strokeDasharray="2,4"
          />
          <ReferenceArea
            y1={regularity.avgOffsetMin - 15}
            y2={regularity.avgOffsetMin + 15}
            fadeEdges={false}
            stroke="var(--rule)"
            strokeStyle="dashed"
            fill="color-mix(in srgb, var(--foreground) 8%, transparent)"
          />
          <Line
            dataKey="offsetMin"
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
            formatValue={(val) => formatBedtimeOffset(val)}
          />
          <XAxis numTicks={{ base: 3, sm: 5, md: 7 }} hoverEffect="none" />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const p = point as unknown as (typeof points)[number];
              const delta = Math.round(p.offsetMin - regularity.avgOffsetMin);
              const deltaText =
                delta === 0
                  ? "ON AVG"
                  : delta > 0
                    ? `+${delta}M LATER`
                    : `${delta}M EARLIER`;
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(p.dateStr)} {p.label}
                  </div>
                  <div>BEDTIME {p.bedtime}</div>
                  <div className="opacity-70">{deltaText}</div>
                </div>
              );
            }}
          />
        </LineChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <span className="data text-[12px] text-muted-foreground">
          Range{" "}
          <span className="text-foreground">{regularity.earliestBedtime}</span>–
          <span className="text-foreground">{regularity.latestBedtime}</span> ·
          spread <span className="text-foreground">±{regularity.spreadStdDevMin}m</span>
        </span>
        <span className="data text-[11px] text-muted-foreground">
          DASHED BAND = AVG ±15 MIN
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Bedtime regularity</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Bedtime</th>
          </tr>
        </thead>
        <tbody>
          {regularity.points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{p.date}</th>
              <td>{p.bedtime}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
