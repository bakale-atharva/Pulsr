"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { SegmentEditor } from "@/components/sleep/segment-editor";
import { Button } from "@/components/ui/button";
import { addDays } from "@/lib/dates";
import {
  epochMsToLocalDateTime,
  localDateTimeToEpochMs,
  summarizeSegments,
  validateAndSortSleepNight,
  wakingDateFromEndAt,
  type SleepSegmentInput,
} from "@/lib/health/sleep-reference";

function parseWholeMinutes(value: string, label: string): number {
  const num = Number(value.trim());
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label} must be 0 or greater`);
  }
  return num;
}

export function SleepEntryForm({
  today,
  timeZone,
  editingNight,
  onSaved,
  onCancel,
}: {
  today: string;
  timeZone: string;
  editingNight: Doc<"sleepNights"> | null;
  onSaved: (savedDate: string) => void;
  onCancel?: () => void;
}) {
  const saveNight = useMutation(api.sleep.save);

  const initialStart = editingNight
    ? epochMsToLocalDateTime(editingNight.startAt, timeZone)
    : { date: addDays(today, -1), time: "23:40" };
  const initialEnd = editingNight
    ? epochMsToLocalDateTime(editingNight.endAt, timeZone)
    : { date: today, time: "07:10" };

  const [startDate, setStartDate] = useState(initialStart.date);
  const [startTime, setStartTime] = useState(initialStart.time);
  const [endDate, setEndDate] = useState(initialEnd.date);
  const [endTime, setEndTime] = useState(initialEnd.time);
  const [deepMin, setDeepMin] = useState(
    editingNight ? String(editingNight.deepMin) : "75",
  );
  const [lightMin, setLightMin] = useState(
    editingNight ? String(editingNight.lightMin) : "255",
  );
  const [remMin, setRemMin] = useState(
    editingNight ? String(editingNight.remMin) : "100",
  );
  const [awakeMin, setAwakeMin] = useState(
    editingNight ? String(editingNight.awakeMin) : "20",
  );
  const [wakeups, setWakeups] = useState(
    editingNight ? String(editingNight.wakeups) : "1",
  );
  const [segments, setSegments] = useState<SleepSegmentInput[]>(
    editingNight ? editingNight.segments : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  let nightStartAt = Number.NaN;
  let nightEndAt = Number.NaN;
  let wakingDatePreview = "";
  try {
    nightStartAt = localDateTimeToEpochMs(startDate, startTime, timeZone);
    nightEndAt = localDateTimeToEpochMs(endDate, endTime, timeZone);
    if (nightEndAt > nightStartAt) {
      wakingDatePreview = wakingDateFromEndAt(nightEndAt, timeZone);
    }
  } catch {
    // Incomplete date/time input while typing
  }

  function handleSyncTotalsFromSegments() {
    if (segments.length === 0) return;
    const totals = summarizeSegments(segments);
    setDeepMin(String(totals.deepMin));
    setLightMin(String(totals.lightMin));
    setRemMin(String(totals.remMin));
    setAwakeMin(String(totals.awakeMin));
    setWakeups(String(totals.wakeups));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    let startAt: number;
    let endAt: number;
    try {
      startAt = localDateTimeToEpochMs(startDate, startTime, timeZone);
      endAt = localDateTimeToEpochMs(endDate, endTime, timeZone);
    } catch {
      setError("Enter valid start and end dates and times.");
      return;
    }

    let deep: number;
    let light: number;
    let rem: number;
    let awake: number;
    let wakeupCount: number;
    let sortedSegments: SleepSegmentInput[];

    try {
      deep = parseWholeMinutes(deepMin, "Deep minutes");
      light = parseWholeMinutes(lightMin, "Light minutes");
      rem = parseWholeMinutes(remMin, "REM minutes");
      awake = parseWholeMinutes(awakeMin, "Awake minutes");
      wakeupCount = Number(wakeups.trim());
      sortedSegments = validateAndSortSleepNight({
        startAt,
        endAt,
        deepMin: deep,
        lightMin: light,
        remMin: rem,
        awakeMin: awake,
        wakeups: wakeupCount,
        segments,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check your sleep inputs.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveNight({
        ...(editingNight ? { id: editingNight._id } : {}),
        startAt,
        endAt,
        deepMin: deep,
        lightMin: light,
        remMin: rem,
        awakeMin: awake,
        wakeups: wakeupCount,
        segments: sortedSegments,
        source: editingNight?.source ?? "manual",
      });
      onSaved(saved?.date ?? wakingDateFromEndAt(endAt, timeZone));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save sleep night.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="@container/sleep-form space-y-6 border border-rule p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            {editingNight
              ? `Edit night · ${editingNight.date}`
              : "Log sleep night"}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Saved under the local waking date ({timeZone}). Stage totals save even without segments.
          </p>
        </div>
        {wakingDatePreview && (
          <span className="inverted data px-2 py-1 text-[11px] font-medium">
            WAKING DATE {wakingDatePreview}
          </span>
        )}
      </div>

      {/* Start & End */}
      <div className="grid grid-cols-1 gap-4 @xl/sleep-form:grid-cols-2 @3xl/sleep-form:grid-cols-4">
        <div>
          <label htmlFor="sleep-start-date" className="signal-label mb-1.5 block">
            Sleep start date
          </label>
          <input
            id="sleep-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>
        <div>
          <label htmlFor="sleep-start-time" className="signal-label mb-1.5 block">
            Sleep start time
          </label>
          <input
            id="sleep-start-time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>
        <div>
          <label htmlFor="sleep-end-date" className="signal-label mb-1.5 block">
            Wake date
          </label>
          <input
            id="sleep-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>
        <div>
          <label htmlFor="sleep-end-time" className="signal-label mb-1.5 block">
            Wake time
          </label>
          <input
            id="sleep-end-time"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={`${CONTROL_CLASS} data`}
          />
        </div>
      </div>

      {/* Stage Totals & Wakeups */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="signal-label text-foreground">
            Stage totals &amp; wakeups
          </span>
          {segments.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSyncTotalsFromSegments}
            >
              Fill totals from segments
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 @xl/sleep-form:grid-cols-5">
          <div>
            <label htmlFor="sleep-deep" className="signal-label mb-1.5 block">
              Deep (min)
            </label>
            <input
              id="sleep-deep"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={deepMin}
              onChange={(e) => setDeepMin(e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="sleep-light" className="signal-label mb-1.5 block">
              Light (min)
            </label>
            <input
              id="sleep-light"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={lightMin}
              onChange={(e) => setLightMin(e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="sleep-rem" className="signal-label mb-1.5 block">
              REM (min)
            </label>
            <input
              id="sleep-rem"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={remMin}
              onChange={(e) => setRemMin(e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="sleep-awake" className="signal-label mb-1.5 block">
              Awake (min)
            </label>
            <input
              id="sleep-awake"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={awakeMin}
              onChange={(e) => setAwakeMin(e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          <div>
            <label htmlFor="sleep-wakeups" className="signal-label mb-1.5 block">
              Wakeups
            </label>
            <input
              id="sleep-wakeups"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={wakeups}
              onChange={(e) => setWakeups(e.target.value)}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
        </div>
      </div>

      {/* Interactive Segment Editor */}
      <SegmentEditor
        nightStartAt={nightStartAt}
        nightEndAt={nightEndAt}
        timeZone={timeZone}
        segments={segments}
        onChange={setSegments}
      />

      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving
            ? "Saving…"
            : editingNight
              ? "Save changes"
              : "Save sleep night"}
        </Button>
      </div>
    </form>
  );
}
