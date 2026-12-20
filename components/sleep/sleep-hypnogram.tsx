"use client";

import { useMemo, useState } from "react";
import type { Doc } from "@/convex/_generated/dataModel";
import { EmptyState } from "@/components/datamatics";
import { formatShortDate, weekdayShort } from "@/lib/dates";
import {
  computeAsleepMinutes,
  epochMsToLocalDateTime,
  estimateSleepCycles,
  formatDurationMinutes,
  type SleepStage,
} from "@/lib/health/sleep-reference";

const LANES: ReadonlyArray<{
  stage: SleepStage;
  label: string;
  fill: string;
  yIndex: number;
}> = [
  { stage: "awake", label: "AWAKE", fill: "var(--faint)", yIndex: 0 },
  { stage: "rem", label: "REM", fill: "var(--chart-2)", yIndex: 1 },
  { stage: "light", label: "LIGHT", fill: "var(--chart-3)", yIndex: 2 },
  { stage: "deep", label: "DEEP", fill: "var(--chart-1)", yIndex: 3 },
];

const LANE_INDEX: Record<SleepStage, number> = {
  awake: 0,
  rem: 1,
  light: 2,
  deep: 3,
};

const LANE_FILL: Record<SleepStage, string> = {
  awake: "var(--faint)",
  rem: "var(--chart-2)",
  light: "var(--chart-3)",
  deep: "var(--chart-1)",
};

const LANE_LABEL: Record<SleepStage, string> = {
  awake: "Awake",
  rem: "REM",
  light: "Light",
  deep: "Deep",
};

function buildHourTicks(
  startAt: number,
  endAt: number,
  timeZone: string,
): Array<{ ms: number; label: string }> {
  if (endAt <= startAt) return [];
  const firstHour = Math.ceil(startAt / 3_600_000) * 3_600_000;
  const ticks: Array<{ ms: number; label: string }> = [];
  for (let ms = firstHour; ms <= endAt; ms += 3_600_000) {
    ticks.push({
      ms,
      label: epochMsToLocalDateTime(ms, timeZone).time,
    });
  }
  return ticks;
}

export function SleepHypnogram({
  night,
  timeZone,
  onAddSegments,
}: {
  night: Doc<"sleepNights"> | null;
  timeZone: string;
  onAddSegments?: () => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hourTicks = useMemo(() => {
    if (!night) return [];
    return buildHourTicks(night.startAt, night.endAt, timeZone);
  }, [night, timeZone]);

  if (!night) {
    return (
      <EmptyState
        title="No sleep nights logged"
        body="Log a night with your start, wake time, and stage durations to inspect your sleep architecture."
        action={
          onAddSegments && (
            <button
              type="button"
              onClick={onAddSegments}
              className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
            >
              Log first night
            </button>
          )
        }
      />
    );
  }

  const asleepMin = computeAsleepMinutes(night);
  const estCycles = estimateSleepCycles(asleepMin);
  const startClock = epochMsToLocalDateTime(night.startAt, timeZone).time;
  const endClock = epochMsToLocalDateTime(night.endAt, timeZone).time;

  if (night.segments.length === 0) {
    return (
      <EmptyState
        title="No timeline segments for this night"
        body={`Stage totals for ${weekdayShort(night.date)} ${formatShortDate(night.date)} (${startClock}–${endClock}, ${formatDurationMinutes(asleepMin)} asleep) are saved. Add segments in the editor to view the four-lane hypnogram.`}
        action={
          onAddSegments && (
            <button
              type="button"
              onClick={onAddSegments}
              className="inline-flex h-9 items-center rounded-[2px] border border-rule px-3.5 text-sm font-medium hover:border-foreground"
            >
              Add segments
            </button>
          )
        }
      />
    );
  }

  const totalMs = Math.max(1, night.endAt - night.startAt);
  const svgW = 1000;
  const laneH = 38;
  const svgH = laneH * 4;

  const activeSegment =
    hoveredIdx !== null ? night.segments[hoveredIdx] ?? null : null;

  return (
    <figure
      aria-label={`Sleep hypnogram for ${night.date} from ${startClock} to ${endClock}, ${formatDurationMinutes(asleepMin)} asleep, estimated ${estCycles} cycles.`}
      className="@container/hypnogram min-w-0 border border-rule p-4"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="signal-label text-foreground">
            Night timeline · {weekdayShort(night.date)} {formatShortDate(night.date)}
          </span>
          <span className="data text-[11px] text-muted-foreground">
            {startClock} → {endClock}
          </span>
        </div>

        <span className="data text-[11px] text-muted-foreground">
          {activeSegment ? (
            <span className="inverted px-2 py-0.5 font-medium">
              {LANE_LABEL[activeSegment.stage].toUpperCase()} ·{" "}
              {epochMsToLocalDateTime(activeSegment.startAt, timeZone).time}–
              {epochMsToLocalDateTime(activeSegment.endAt, timeZone).time} ·{" "}
              {Math.round(
                (activeSegment.endAt - activeSegment.startAt) / 60_000,
              )}{" "}
              MIN
            </span>
          ) : (
            `EST. ${estCycles} CYCLES (ASLEEP ÷ 90 MIN)`
          )}
        </span>
      </div>

      <div aria-hidden className="flex border border-rule">
        <div className="w-16 shrink-0 border-r border-rule @xl/hypnogram:w-20">
          {LANES.map((lane) => (
            <div
              key={lane.stage}
              className="flex h-[38px] items-center gap-1.5 border-b border-border px-2 last:border-b-0"
            >
              <span
                className="size-[7px] shrink-0"
                style={{ background: lane.fill }}
              />
              <span className="data text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                {lane.label}
              </span>
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
            className="block h-[152px] w-full"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Lane divider hairlines */}
            {[1, 2, 3].map((row) => (
              <line
                key={row}
                x1={0}
                x2={svgW}
                y1={row * laneH}
                y2={row * laneH}
                stroke="var(--border)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {/* Hourly vertical tick hairlines */}
            {hourTicks.map((tick) => {
              const x = ((tick.ms - night.startAt) / totalMs) * svgW;
              return (
                <line
                  key={tick.ms}
                  x1={x}
                  x2={x}
                  y1={0}
                  y2={svgH}
                  stroke="var(--border)"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {/* Vertical step connectors between touching/sequential segments */}
            {night.segments.map((seg, idx) => {
              if (idx === 0) return null;
              const prev = night.segments[idx - 1];
              const x = ((seg.startAt - night.startAt) / totalMs) * svgW;
              const y1 = LANE_INDEX[prev.stage] * laneH + laneH / 2;
              const y2 = LANE_INDEX[seg.stage] * laneH + laneH / 2;
              if (y1 === y2) return null;
              return (
                <line
                  key={`step-${idx}`}
                  x1={x}
                  x2={x}
                  y1={Math.min(y1, y2)}
                  y2={Math.max(y1, y2)}
                  stroke="var(--rule)"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {/* Segment bars */}
            {night.segments.map((seg, idx) => {
              const x = ((seg.startAt - night.startAt) / totalMs) * svgW;
              const w = Math.max(
                2,
                ((seg.endAt - seg.startAt) / totalMs) * svgW,
              );
              const y = LANE_INDEX[seg.stage] * laneH + 7;
              const h = laneH - 14;
              const isHovered = hoveredIdx === idx;

              return (
                <rect
                  key={`${idx}-${seg.startAt}`}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={isHovered ? "var(--foreground)" : LANE_FILL[seg.stage]}
                  opacity={
                    seg.stage === "awake" && !isHovered ? 0.6 : 1
                  }
                  onMouseEnter={() => setHoveredIdx(idx)}
                  className="cursor-crosshair"
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Time axis under hypnogram */}
      <div
        aria-hidden
        className="mt-2 flex justify-between pl-16 text-[10px] text-muted-foreground @xl/hypnogram:pl-20"
      >
        <span className="data">{startClock}</span>
        {hourTicks.length > 0 && (
          <span className="data hidden @xl/hypnogram:inline">
            {hourTicks[Math.floor(hourTicks.length / 2)].label}
          </span>
        )}
        <span className="data">{endClock}</span>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-4">
          {LANES.map((lane) => (
            <span
              key={lane.stage}
              className="data inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
            >
              <span
                aria-hidden
                className="size-[7px] shrink-0"
                style={{ background: lane.fill }}
              />
              {lane.label}
            </span>
          ))}
        </div>
        <span className="data text-[11px] text-muted-foreground">
          {night.segments.length} SEGMENTS · {formatDurationMinutes(asleepMin)}{" "}
          ASLEEP
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Sleep segments for {night.date}</caption>
        <thead>
          <tr>
            <th scope="col">Stage</th>
            <th scope="col">Start</th>
            <th scope="col">End</th>
            <th scope="col">Duration</th>
          </tr>
        </thead>
        <tbody>
          {night.segments.map((seg, idx) => (
            <tr key={`${idx}-${seg.startAt}`}>
              <th scope="row">{LANE_LABEL[seg.stage]}</th>
              <td>{epochMsToLocalDateTime(seg.startAt, timeZone).time}</td>
              <td>{epochMsToLocalDateTime(seg.endAt, timeZone).time}</td>
              <td>
                {Math.round((seg.endAt - seg.startAt) / 60_000)} min
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
