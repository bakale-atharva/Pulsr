"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { Button } from "@/components/ui/button";
import {
  epochMsToLocalDateTime,
  findOverlappingSegmentIndices,
  resolveClockTimeInNight,
  type SleepSegmentInput,
  type SleepStage,
} from "@/lib/health/sleep-reference";

const STAGES: ReadonlyArray<{
  id: SleepStage;
  label: string;
  short: string;
  swatch: string;
}> = [
  { id: "awake", label: "Awake", short: "AWAKE", swatch: "var(--faint)" },
  { id: "rem", label: "REM", short: "REM", swatch: "var(--chart-2)" },
  { id: "light", label: "Light", short: "LIGHT", swatch: "var(--chart-3)" },
  { id: "deep", label: "Deep", short: "DEEP", swatch: "var(--chart-1)" },
];

const STAGE_LABEL: Record<SleepStage, string> = {
  awake: "Awake",
  rem: "REM",
  light: "Light",
  deep: "Deep",
};

const SNAP_MS = 5 * 60_000;
const MIN_BLOCK_MS = 60_000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function snapMs(ms: number, origin: number): number {
  return origin + Math.round((ms - origin) / SNAP_MS) * SNAP_MS;
}

type DragSession = {
  index: number;
  mode: "move" | "resize-start" | "resize-end";
  startClientX: number;
  startClientY: number;
  origStartAt: number;
  origEndAt: number;
  origStage: SleepStage;
  trackWidth: number;
  trackHeight: number;
};

export function SegmentEditor({
  nightStartAt,
  nightEndAt,
  timeZone,
  segments,
  onChange,
}: {
  nightStartAt: number;
  nightEndAt: number;
  timeZone: string;
  segments: SleepSegmentInput[];
  onChange: (next: SleepSegmentInput[]) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [newStage, setNewStage] = useState<SleepStage>("light");
  const [draftStartClock, setDraftStartClock] = useState<string | null>(null);
  const [draftEndClock, setDraftEndClock] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const validWindow =
    Number.isFinite(nightStartAt) &&
    Number.isFinite(nightEndAt) &&
    nightEndAt > nightStartAt;
  const totalMs = validWindow ? nightEndAt - nightStartAt : 1;

  const overlapping = findOverlappingSegmentIndices(segments);

  const lastEnd =
    segments.length > 0
      ? Math.max(...segments.map((s) => s.endAt))
      : nightStartAt;
  const defaultStartMs = validWindow
    ? clamp(lastEnd, nightStartAt, Math.max(nightStartAt, nightEndAt - MIN_BLOCK_MS))
    : 0;
  const defaultEndMs = validWindow
    ? clamp(defaultStartMs + 30 * 60_000, defaultStartMs + MIN_BLOCK_MS, nightEndAt)
    : 0;

  const addStartClock =
    draftStartClock ??
    (validWindow ? epochMsToLocalDateTime(defaultStartMs, timeZone).time : "23:40");
  const addEndClock =
    draftEndClock ??
    (validWindow ? epochMsToLocalDateTime(defaultEndMs, timeZone).time : "00:10");

  function handleAddSegment() {
    if (!validWindow) return;
    setAddError(null);
    let startAt: number;
    let endAt: number;
    try {
      startAt = resolveClockTimeInNight(
        addStartClock,
        nightStartAt,
        nightEndAt,
        timeZone,
      );
      endAt = resolveClockTimeInNight(
        addEndClock,
        nightStartAt,
        nightEndAt,
        timeZone,
      );
    } catch {
      setAddError("Enter valid HH:MM start and end times.");
      return;
    }

    if (endAt <= startAt) {
      setAddError("Segment end time must be after start time.");
      return;
    }
    if (startAt < nightStartAt || endAt > nightEndAt) {
      setAddError("Segment must sit inside the sleep start and end times.");
      return;
    }

    const next = [...segments, { stage: newStage, startAt, endAt }];
    onChange(next);
    setSelectedIndex(next.length - 1);
    setDraftStartClock(null);
    setDraftEndClock(null);
  }

  function handleLaneClick(
    event: React.MouseEvent<HTMLDivElement>,
    stage: SleepStage,
  ) {
    if (!validWindow || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;

    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const rawStart = snapMs(nightStartAt + ratio * totalMs, nightStartAt);
    const startAt = clamp(
      rawStart,
      nightStartAt,
      Math.max(nightStartAt, nightEndAt - 5 * 60_000),
    );
    const proposedEnd = Math.min(nightEndAt, startAt + 30 * 60_000);

    // Trim end if another segment starts inside [startAt, proposedEnd]
    let endAt = proposedEnd;
    for (const seg of segments) {
      if (seg.startAt > startAt && seg.startAt < endAt) {
        endAt = seg.startAt;
      }
      // If click lands inside an existing block, don't auto-insert an overlap
      if (startAt >= seg.startAt && startAt < seg.endAt) {
        return;
      }
    }
    if (endAt - startAt < MIN_BLOCK_MS) return;

    const next = [...segments, { stage, startAt, endAt }];
    onChange(next);
    setSelectedIndex(next.length - 1);
    setAddError(null);
  }

  function startPointerDrag(
    event: ReactPointerEvent<HTMLElement>,
    index: number,
    mode: DragSession["mode"],
  ) {
    if (!validWindow) return;
    event.stopPropagation();
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const seg = segments[index];
    if (!seg) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      index,
      mode,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origStartAt: seg.startAt,
      origEndAt: seg.endAt,
      origStage: seg.stage,
      trackWidth: rect.width,
      trackHeight: rect.height,
    };
    setSelectedIndex(index);
    setDraggingIndex(index);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || !validWindow) return;

    const dx = event.clientX - drag.startClientX;
    const dt = (dx / drag.trackWidth) * totalMs;
    const orig = segments[drag.index];
    if (!orig) return;

    let nextStart = drag.origStartAt;
    let nextEnd = drag.origEndAt;
    let nextStage = drag.origStage;

    if (drag.mode === "move") {
      const span = drag.origEndAt - drag.origStartAt;
      const snapped = snapMs(drag.origStartAt + dt, nightStartAt);
      nextStart = clamp(snapped, nightStartAt, nightEndAt - span);
      nextEnd = nextStart + span;

      const dy = event.clientY - drag.startClientY;
      const laneHeight = drag.trackHeight / STAGES.length;
      const origLaneIdx = STAGES.findIndex((s) => s.id === drag.origStage);
      const laneShift = Math.round(dy / laneHeight);
      const targetLaneIdx = clamp(
        origLaneIdx + laneShift,
        0,
        STAGES.length - 1,
      );
      nextStage = STAGES[targetLaneIdx].id;
    } else if (drag.mode === "resize-start") {
      const snapped = snapMs(drag.origStartAt + dt, nightStartAt);
      nextStart = clamp(snapped, nightStartAt, drag.origEndAt - MIN_BLOCK_MS);
    } else {
      const snapped = snapMs(drag.origEndAt + dt, nightStartAt);
      nextEnd = clamp(snapped, drag.origStartAt + MIN_BLOCK_MS, nightEndAt);
    }

    const updated = segments.map((s, idx) =>
      idx === drag.index
        ? { stage: nextStage, startAt: nextStart, endAt: nextEnd }
        : s,
    );
    onChange(updated);
  }

  function endPointerDrag(event: ReactPointerEvent<HTMLElement>) {
    if (!dragRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDraggingIndex(null);
  }

  function handleBlockKeyDown(
    event: React.KeyboardEvent<HTMLDivElement>,
    index: number,
  ) {
    const seg = segments[index];
    if (!seg || !validWindow) return;

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onChange(segments.filter((_, i) => i !== index));
      setSelectedIndex(null);
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? SNAP_MS : -SNAP_MS;
      const span = seg.endAt - seg.startAt;
      const nextStart = clamp(seg.startAt + delta, nightStartAt, nightEndAt - span);
      onChange(
        segments.map((s, i) =>
          i === index ? { ...s, startAt: nextStart, endAt: nextStart + span } : s,
        ),
      );
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const curIdx = STAGES.findIndex((s) => s.id === seg.stage);
      const nextIdx = clamp(
        curIdx + (event.key === "ArrowDown" ? 1 : -1),
        0,
        STAGES.length - 1,
      );
      onChange(
        segments.map((s, i) =>
          i === index ? { ...s, stage: STAGES[nextIdx].id } : s,
        ),
      );
    }
  }

  function updateTypedRow(
    index: number,
    patch: Partial<{ stage: SleepStage; startClock: string; endClock: string }>,
  ) {
    const cur = segments[index];
    if (!cur || !validWindow) return;
    const nextStage = patch.stage ?? cur.stage;
    let nextStart = cur.startAt;
    let nextEnd = cur.endAt;

    if (patch.startClock !== undefined) {
      try {
        nextStart = resolveClockTimeInNight(
          patch.startClock,
          nightStartAt,
          nightEndAt,
          timeZone,
        );
      } catch {
        return;
      }
    }
    if (patch.endClock !== undefined) {
      try {
        nextEnd = resolveClockTimeInNight(
          patch.endClock,
          nightStartAt,
          nightEndAt,
          timeZone,
        );
      } catch {
        return;
      }
    }

    onChange(
      segments.map((s, i) =>
        i === index
          ? { stage: nextStage, startAt: nextStart, endAt: nextEnd }
          : s,
      ),
    );
  }

  if (!validWindow) {
    return (
      <div className="border border-rule p-4 text-[13px] text-muted-foreground">
        Set a valid start and end time (end after start) to edit segments.
      </div>
    );
  }

  const startClockLabel = epochMsToLocalDateTime(nightStartAt, timeZone).time;
  const endClockLabel = epochMsToLocalDateTime(nightEndAt, timeZone).time;

  return (
    <div className="@container/segment-editor space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="signal-label text-foreground">
            Segment editor ({String(segments.length).padStart(2, "0")})
          </span>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Click an empty lane to insert a block, drag blocks across time or stages, resize edges, or type exact times below.
          </p>
        </div>
        {segments.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onChange([]);
              setSelectedIndex(null);
            }}
          >
            Clear segments
          </Button>
        )}
      </div>

      {/* Visual 4-lane drag track */}
      <div className="border border-rule">
        <div className="flex items-center justify-between border-b border-rule px-3 py-2">
          <span className="data text-[11px] text-muted-foreground">
            {startClockLabel}
          </span>
          <span className="signal-label text-[10px]">
            4-lane timeline · {Math.round(totalMs / 60_000)} min
          </span>
          <span className="data text-[11px] text-muted-foreground">
            {endClockLabel}
          </span>
        </div>

        <div className="flex">
          <div className="w-16 shrink-0 border-r border-rule">
            {STAGES.map((stage) => (
              <div
                key={stage.id}
                className="flex h-10 items-center gap-1.5 border-b border-border px-2 last:border-b-0"
              >
                <span
                  aria-hidden
                  className="size-[7px] shrink-0"
                  style={{ background: stage.swatch }}
                />
                <span className="data text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  {stage.short}
                </span>
              </div>
            ))}
          </div>

          <div ref={trackRef} className="relative min-w-0 flex-1 select-none">
            {STAGES.map((stage) => (
              <div
                key={stage.id}
                onClick={(e) => handleLaneClick(e, stage.id)}
                className="relative h-10 border-b border-border last:border-b-0"
              >
                {segments.map((seg, index) => {
                  if (seg.stage !== stage.id) return null;
                  const leftPct = clamp(
                    ((seg.startAt - nightStartAt) / totalMs) * 100,
                    0,
                    100,
                  );
                  const widthPct = clamp(
                    ((seg.endAt - seg.startAt) / totalMs) * 100,
                    0.5,
                    100 - leftPct,
                  );
                  const isActive =
                    draggingIndex === index || selectedIndex === index;
                  const isOverlap = overlapping.has(index);
                  const mins = Math.max(
                    0,
                    Math.round((seg.endAt - seg.startAt) / 60_000),
                  );

                  return (
                    <div
                      key={`${index}-${seg.startAt}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${STAGE_LABEL[seg.stage]} segment, ${mins} minutes`}
                      onKeyDown={(e) => handleBlockKeyDown(e, index)}
                      onPointerDown={(e) => startPointerDrag(e, index, "move")}
                      onPointerMove={handlePointerMove}
                      onPointerUp={endPointerDrag}
                      onPointerCancel={endPointerDrag}
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                      }}
                      className={`group absolute inset-y-1 flex cursor-grab items-center justify-center overflow-hidden border px-1 touch-none active:cursor-grabbing ${
                        isOverlap
                          ? "border-destructive bg-popover text-destructive"
                          : isActive
                            ? "inverted border-foreground"
                            : "border-rule bg-popover text-foreground hover:border-foreground"
                      }`}
                    >
                      <span
                        aria-hidden
                        onPointerDown={(e) =>
                          startPointerDrag(e, index, "resize-start")
                        }
                        onPointerMove={handlePointerMove}
                        onPointerUp={endPointerDrag}
                        onPointerCancel={endPointerDrag}
                        className="absolute inset-y-0 left-0 w-2 cursor-ew-resize"
                      />
                      <span className="data truncate text-[10px]">
                        {mins}m
                      </span>
                      <span
                        aria-hidden
                        onPointerDown={(e) =>
                          startPointerDrag(e, index, "resize-end")
                        }
                        onPointerMove={handlePointerMove}
                        onPointerUp={endPointerDrag}
                        onPointerCancel={endPointerDrag}
                        className="absolute inset-y-0 right-0 w-2 cursor-ew-resize"
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {overlapping.size > 0 && (
        <p className="text-[13px] text-destructive">
          Some segments overlap. Drag or adjust their times so each block sits in its own window.
        </p>
      )}

      {/* Quick Add Segment */}
      <div className="grid grid-cols-1 gap-3 border border-rule p-3 @xl/segment-editor:grid-cols-[1fr_1fr_1fr_auto] @xl/segment-editor:items-end">
        <div>
          <label htmlFor="seg-add-stage" className="signal-label mb-1.5 block">
            Stage
          </label>
          <select
            id="seg-add-stage"
            value={newStage}
            onChange={(e) => setNewStage(e.target.value as SleepStage)}
            className={CONTROL_CLASS}
          >
            {STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="seg-add-start" className="signal-label mb-1.5 block">
            Start ({timeZone.split("/").pop()})
          </label>
          <input
            id="seg-add-start"
            type="time"
            value={addStartClock}
            onChange={(e) => setDraftStartClock(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>

        <div>
          <label htmlFor="seg-add-end" className="signal-label mb-1.5 block">
            End
          </label>
          <input
            id="seg-add-end"
            type="time"
            value={addEndClock}
            onChange={(e) => setDraftEndClock(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>

        <Button type="button" variant="outline" onClick={handleAddSegment}>
          <Plus className="size-4" aria-hidden />
          Add segment
        </Button>
      </div>

      {addError && <p className="text-[13px] text-destructive">{addError}</p>}

      {/* Typed Segment Table */}
      {segments.length > 0 && (
        <div className="border-t border-rule">
          {segments.map((seg, index) => {
            const startClock = epochMsToLocalDateTime(
              seg.startAt,
              timeZone,
            ).time;
            const endClock = epochMsToLocalDateTime(seg.endAt, timeZone).time;
            const mins = Math.round((seg.endAt - seg.startAt) / 60_000);
            const invalidSpan =
              seg.endAt <= seg.startAt ||
              seg.startAt < nightStartAt ||
              seg.endAt > nightEndAt;
            const isOverlap = overlapping.has(index);

            return (
              <div
                key={`${index}-${seg.stage}-${seg.startAt}`}
                onFocus={() => setSelectedIndex(index)}
                className={`grid grid-cols-1 gap-2 border-b border-border px-2 py-2.5 @xl/segment-editor:grid-cols-[120px_1fr_1fr_80px_auto] @xl/segment-editor:items-center @xl/segment-editor:gap-3 ${
                  isOverlap || invalidSpan ? "border-l-2 border-l-destructive" : ""
                }`}
              >
                <select
                  aria-label={`Segment ${index + 1} stage`}
                  value={seg.stage}
                  onChange={(e) =>
                    updateTypedRow(index, {
                      stage: e.target.value as SleepStage,
                    })
                  }
                  className={CONTROL_CLASS}
                >
                  {STAGES.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.label}
                    </option>
                  ))}
                </select>

                <input
                  aria-label={`Segment ${index + 1} start`}
                  type="time"
                  value={startClock}
                  onChange={(e) =>
                    updateTypedRow(index, { startClock: e.target.value })
                  }
                  className={`${CONTROL_CLASS} data`}
                />

                <input
                  aria-label={`Segment ${index + 1} end`}
                  type="time"
                  value={endClock}
                  onChange={(e) =>
                    updateTypedRow(index, { endClock: e.target.value })
                  }
                  className={`${CONTROL_CLASS} data`}
                />

                <span
                  className={`data text-[12px] ${
                    invalidSpan || isOverlap
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  {mins} min
                </span>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove segment ${index + 1}`}
                  onClick={() => {
                    onChange(segments.filter((_, i) => i !== index));
                    setSelectedIndex(null);
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
