"use client";

import { useMemo } from "react";
import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ReferenceArea } from "@/components/charts/reference-area";
import { ChartTooltip } from "@/components/charts/tooltip";
import { YAxis } from "@/components/charts/y-axis";
import { EmptyState } from "@/components/datamatics";
import { formatShortDate, weekdayShort } from "@/lib/dates";
import { formatNutrientAmount } from "@/lib/nutrients";

export type CalorieRangeDay = {
  date: string;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  minKcal: number;
  maxKcal: number;
  isRest: boolean;
  count: number;
  hasIncomplete: boolean;
  hasEstimate: boolean;
};

type ChartDatum = CalorieRangeDay & {
  label: string;
  kcalPlot: number;
};

export function CalorieChart({
  days,
  windowDays,
  trainingMin,
  trainingMax,
  restMin,
  restMax,
}: {
  days: CalorieRangeDay[];
  windowDays: 14 | 30;
  trainingMin: number;
  trainingMax: number;
  restMin: number;
  restMax: number;
}) {
  const loggedDays = useMemo(
    () => days.filter((day) => day.count > 0),
    [days],
  );

  const chartData = useMemo<ChartDatum[]>(
    () =>
      days.map((day) => ({
        ...day,
        label: formatShortDate(day.date),
        kcalPlot: day.kcal ?? 0,
      })),
    [days],
  );

  if (loggedDays.length === 0) {
    return (
      <EmptyState
        title="No calorie history"
        body="Log meals on any day to compare your daily intake against your training and rest target ranges."
      />
    );
  }

  const knownKcals = loggedDays
    .map((day) => day.kcal)
    .filter((kcal): kcal is number => kcal !== null);
  const avgKcal =
    knownKcals.length > 0
      ? Math.round(
          knownKcals.reduce((sum, val) => sum + val, 0) / knownKcals.length,
        )
      : null;

  return (
    <figure
      aria-label={`Calories over the last ${windowDays} days across ${loggedDays.length} logged days.`}
      className="@container/chart min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <span className="signal-label text-foreground">
          Last {windowDays} days · Daily kcal vs target
        </span>
        <span className="data text-[11px] text-muted-foreground">
          TRAINING {trainingMin}–{trainingMax} · REST {restMin}–{restMax} KCAL
        </span>
      </div>

      <div aria-hidden className="min-w-0">
        <BarChart
          data={chartData}
          xDataKey="label"
          aspectRatio="2.6 / 1"
          margin={{ top: 16, right: 12, bottom: 32, left: 48 }}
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
          <ReferenceArea
            y1={trainingMin}
            y2={trainingMax}
            fadeEdges={false}
            stroke="var(--rule)"
            strokeStyle="dashed"
            fill="color-mix(in srgb, var(--foreground) 8%, transparent)"
          />
          <Bar
            dataKey="kcalPlot"
            fill="var(--foreground)"
            stroke="var(--foreground)"
            lineCap="butt"
            animate={false}
            fadedOpacity={0.35}
          />
          <YAxis
            numTicks={4}
            formatLargeNumbers={false}
            formatValue={(val) => String(Math.round(val))}
          />
          <BarXAxis maxLabels={{ base: 4, sm: 7, md: 10 }} />
          <ChartTooltip
            showCrosshair={false}
            showDots={false}
            showDatePill={false}
            damping={0}
            content={({ point }) => {
              const d = point as unknown as ChartDatum;
              return (
                <div className="data space-y-1 px-3 py-2 text-[11px] leading-4">
                  <div className="font-medium">
                    {weekdayShort(d.date)} {d.label} ·{" "}
                    {d.isRest ? "REST" : "TRAINING"}
                  </div>
                  <div>
                    INTAKE:{" "}
                    {d.count === 0
                      ? "NOTHING LOGGED"
                      : formatNutrientAmount(d.kcal, "kcal", 0)}
                  </div>
                  <div>
                    TARGET: {d.minKcal}–{d.maxKcal} kcal
                  </div>
                  {d.count > 0 && (
                    <div>
                      PROTEIN: {formatNutrientAmount(d.protein, "g")}
                      {d.hasIncomplete ? " · INCOMPLETE" : ""}
                      {d.hasEstimate ? " · EST" : ""}
                    </div>
                  )}
                </div>
              );
            }}
          />
        </BarChart>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <span className="data text-[12px] text-muted-foreground">
          <span className="text-foreground">{loggedDays.length}</span>/{windowDays}{" "}
          days logged
          {avgKcal !== null ? (
            <>
              {" "}
              · avg <span className="text-foreground">{avgKcal}</span> kcal
            </>
          ) : (
            " · avg incomplete"
          )}
        </span>
        <span className="data text-[11px] text-muted-foreground">
          DASHED BAND = TRAINING TARGET
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Daily calories over the last {windowDays} days</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Day type</th>
            <th scope="col">Calories</th>
            <th scope="col">Target</th>
          </tr>
        </thead>
        <tbody>
          {loggedDays.map((day) => (
            <tr key={day.date}>
              <th scope="row">{day.date}</th>
              <td>{day.isRest ? "Rest" : "Training"}</td>
              <td>{formatNutrientAmount(day.kcal, "kcal", 0)}</td>
              <td>
                {day.minKcal}–{day.maxKcal} kcal
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
