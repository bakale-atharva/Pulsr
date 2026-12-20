"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { Pause, Play, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { Button } from "@/components/ui/button";
import { formatMmSs } from "@/components/training/rest-timer";
import type { HeartRateZone } from "@/lib/health/heart-rate";
import {
  CARDIO_DAYS,
  type CardioDayNumber,
  type CardioOption,
} from "@/lib/training/plan";
import { formatClockTime } from "@/lib/water";

type TimerPhase = "idle" | "work" | "rest" | "done";

function parseMileInput(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes(":")) {
    const [mStr, sStr] = trimmed.split(":");
    const m = Number(mStr);
    const s = Number(sStr);
    if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0 || s >= 60) {
      return Number.NaN;
    }
    return Math.round(m * 60 + s);
  }
  const sec = Number(trimmed);
  if (!Number.isFinite(sec) || sec <= 0) return Number.NaN;
  return Math.round(sec);
}

function formatMileSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function CardioLogger({
  date,
  timeZone,
  planDay,
  phase,
  age,
  zones,
  cardioLogs,
}: {
  date: string;
  timeZone: string;
  planDay: CardioDayNumber;
  phase: 1 | 2;
  age: number;
  zones: HeartRateZone[];
  cardioLogs: Doc<"cardioLogs">[];
}) {
  const spec = CARDIO_DAYS[planDay];
  const zone = zones.find((z) => z.day === planDay);
  const logCardio = useMutation(api.training.logCardio);
  const removeCardio = useMutation(api.training.removeCardio);

  const [selectedOptionId, setSelectedOptionId] = useState<CardioOption["id"]>(
    spec.options[0]?.id ?? "intervals-30-60",
  );
  const activeOption =
    spec.options.find((o) => o.id === selectedOptionId) ?? null;

  // Interval / session timer state
  const isIntervalCapable =
    planDay === 6 &&
    activeOption !== null &&
    activeOption.workSec !== undefined &&
    activeOption.restSec !== undefined;

  const [intervalRounds, setIntervalRounds] = useState<number>(
    activeOption?.defaultRounds ?? 6,
  );
  const [timerPhase, setTimerPhase] = useState<TimerPhase>("idle");
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(
    isIntervalCapable
      ? activeOption.workSec!
      : (phase === 1 && planDay === 1 ? 20 : spec.minutesMin) * 60,
  );
  const [timerRunning, setTimerRunning] = useState(false);

  // Form state
  const [activity, setActivity] = useState(
    activeOption?.defaultActivity ??
      (planDay === 1 ? "Jog / brisk walk" : planDay === 5 ? "Steady run" : "Sprints"),
  );
  const [minutesInput, setMinutesInput] = useState(
    String(
      activeOption?.defaultMinutes ??
        (phase === 1 && planDay === 1 ? 20 : spec.minutesMin),
    ),
  );
  const [avgHrInput, setAvgHrInput] = useState("");
  const [peakHrInput, setPeakHrInput] = useState("");
  const [roundsInput, setRoundsInput] = useState(
    activeOption?.defaultRounds ? String(activeOption.defaultRounds) : "",
  );
  const [mileInput, setMileInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync defaults when Day 6 option switches
  function handleOptionChange(nextId: CardioOption["id"]) {
    setSelectedOptionId(nextId);
    const opt = spec.options.find((o) => o.id === nextId);
    if (!opt) return;
    setActivity(opt.defaultActivity);
    setMinutesInput(String(opt.defaultMinutes));
    setRoundsInput(opt.defaultRounds ? String(opt.defaultRounds) : "");
    if (opt.workSec && opt.restSec && opt.defaultRounds) {
      setIntervalRounds(opt.defaultRounds);
      setTimerPhase("idle");
      setCurrentRound(1);
      setSecondsLeft(opt.workSec);
      setTimerRunning(false);
    } else {
      setTimerPhase("idle");
      setSecondsLeft(opt.defaultMinutes * 60);
      setTimerRunning(false);
    }
  }

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        // Transition when timer reaches 0
        if (isIntervalCapable && activeOption) {
          if (timerPhase === "work") {
            if (currentRound >= intervalRounds) {
              setTimerPhase("done");
              setTimerRunning(false);
              return 0;
            }
            setTimerPhase("rest");
            return activeOption.restSec!;
          }
          if (timerPhase === "rest") {
            setCurrentRound((r) => r + 1);
            setTimerPhase("work");
            return activeOption.workSec!;
          }
        }

        setTimerPhase("done");
        setTimerRunning(false);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    timerRunning,
    isIntervalCapable,
    activeOption,
    timerPhase,
    currentRound,
    intervalRounds,
  ]);

  function startOrToggleTimer() {
    if (timerPhase === "idle" || timerPhase === "done") {
      setCurrentRound(1);
      setTimerPhase("work");
      setSecondsLeft(
        isIntervalCapable && activeOption
          ? activeOption.workSec!
          : (Number(minutesInput) > 0 ? Number(minutesInput) : spec.minutesMin) * 60,
      );
      setTimerRunning(true);
      return;
    }
    setTimerRunning((r) => !r);
  }

  function resetTimer() {
    setTimerRunning(false);
    setTimerPhase("idle");
    setCurrentRound(1);
    setSecondsLeft(
      isIntervalCapable && activeOption
        ? activeOption.workSec!
        : (Number(minutesInput) > 0 ? Number(minutesInput) : spec.minutesMin) * 60,
    );
  }

  function skipIntervalPhase() {
    if (!isIntervalCapable || !activeOption) return;
    if (timerPhase === "work") {
      if (currentRound >= intervalRounds) {
        setTimerPhase("done");
        setTimerRunning(false);
        setSecondsLeft(0);
      } else {
        setTimerPhase("rest");
        setSecondsLeft(activeOption.restSec!);
      }
    } else if (timerPhase === "rest") {
      setCurrentRound((r) => r + 1);
      setTimerPhase("work");
      setSecondsLeft(activeOption.workSec!);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmedActivity = activity.trim();
    if (!trimmedActivity) {
      setError("Enter an activity");
      return;
    }
    const minutes = Number(minutesInput);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      setError("Enter minutes greater than 0");
      return;
    }

    const avgHr = avgHrInput.trim() ? Number(avgHrInput) : undefined;
    if (avgHr !== undefined && (!Number.isFinite(avgHr) || avgHr < 30 || avgHr > 240)) {
      setError("Average HR must be between 30 and 240 bpm");
      return;
    }

    const peakHr = peakHrInput.trim() ? Number(peakHrInput) : undefined;
    if (peakHr !== undefined && (!Number.isFinite(peakHr) || peakHr < 30 || peakHr > 240)) {
      setError("Peak HR must be between 30 and 240 bpm");
      return;
    }

    const rounds = roundsInput.trim() ? Number(roundsInput) : undefined;
    if (rounds !== undefined && (!Number.isFinite(rounds) || rounds <= 0)) {
      setError("Rounds must be greater than 0");
      return;
    }

    const mileSeconds = parseMileInput(mileInput);
    if (mileSeconds !== undefined && Number.isNaN(mileSeconds)) {
      setError("Enter mile time as mm:ss (e.g. 7:15) or seconds");
      return;
    }

    setSubmitting(true);
    try {
      await logCardio({
        date,
        at: Date.now(),
        activity: trimmedActivity,
        minutes,
        ...(avgHr === undefined ? {} : { avgHr }),
        ...(peakHr === undefined ? {} : { peakHr }),
        ...(rounds === undefined ? {} : { rounds }),
        ...(mileSeconds === undefined ? {} : { mileSeconds }),
      });
      setAvgHrInput("");
      setPeakHrInput("");
      setMileInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log cardio");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="@container/cardio space-y-6">
      {/* Target zone & instructions */}
      <section className="border border-rule p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <span className="signal-label">Target heart-rate zone · Age {age}</span>
            <p className="data mt-2 text-[28px] leading-none tracking-[-0.02em]">
              {zone ? `${zone.minBpm}–${zone.maxBpm} BPM` : "—"}
            </p>
            <p className="data mt-1 text-[12px] text-muted-foreground">
              {spec.percentMin}–{spec.percentMax}% OF MAX HR
            </p>
          </div>
          <div className="max-w-[46ch] text-[13px] leading-5 text-muted-foreground">
            <p className="text-foreground">{spec.summary}</p>
            <p className="mt-1">Home option: {spec.homeOptions}.</p>
            {phase === 1 && <p className="mt-1">{spec.breakInNote}</p>}
          </div>
        </div>
      </section>

      {/* Day 6 option picker */}
      {spec.options.length > 0 && (
        <section className="border border-rule p-4">
          <h2 className="signal-label mb-3 text-foreground">
            Day 6 protocol option (after 5–10 min warm-up)
          </h2>
          <div className="grid grid-cols-1 gap-2 @xl/cardio:grid-cols-2">
            {spec.options.map((opt) => {
              const selected = opt.id === selectedOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleOptionChange(opt.id)}
                  className={`border p-3 text-left transition-colors ${
                    selected
                      ? "inverted border-foreground"
                      : "border-rule hover:border-foreground"
                  }`}
                >
                  <div className="data text-[11px] uppercase">
                    Option {opt.code}
                  </div>
                  <div className="mt-1 text-[14px] font-medium">{opt.label}</div>
                  <div
                    className={`mt-1 text-[12px] leading-4 ${
                      selected ? "opacity-80" : "text-muted-foreground"
                    }`}
                  >
                    {opt.description}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Interval / Session Timer */}
      <section className="border border-rule p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="signal-label text-foreground">
                {isIntervalCapable ? "Interval timer" : "Session timer"}
              </span>
              {timerPhase !== "idle" && (
                <span className="inverted data px-1.5 py-0.5 text-[11px] font-medium uppercase">
                  {timerPhase === "work"
                    ? isIntervalCapable
                      ? "All-out"
                      : "Active"
                    : timerPhase === "rest"
                      ? "Easy"
                      : "Done"}
                </span>
              )}
            </div>
            {isIntervalCapable && activeOption && (
              <p className="data mt-1 text-[12px] text-muted-foreground">
                ROUND {currentRound}/{intervalRounds} · {activeOption.workSec}S WORK /{" "}
                {activeOption.restSec}S EASY
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isIntervalCapable && activeOption && (
              <label className="data flex items-center gap-1.5 text-[12px] text-muted-foreground">
                ROUNDS
                <input
                  type="number"
                  min={activeOption.minRounds ?? 1}
                  max={activeOption.maxRounds ?? 20}
                  value={intervalRounds}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 1 && n <= 30) {
                      setIntervalRounds(Math.round(n));
                      setRoundsInput(String(Math.round(n)));
                    }
                  }}
                  className="h-8 w-16 rounded-[2px] border border-input bg-popover px-2 text-[13px] text-foreground dark:bg-input/30"
                />
              </label>
            )}

            <span className="data min-w-[78px] text-right text-[28px] leading-none tracking-[-0.02em]">
              {formatMmSs(secondsLeft)}
            </span>

            <Button type="button" size="sm" onClick={startOrToggleTimer}>
              {timerRunning ? (
                <Pause className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
              {timerRunning ? "Pause" : timerPhase === "done" ? "Restart" : "Start"}
            </Button>

            {isIntervalCapable &&
              (timerPhase === "work" || timerPhase === "rest") && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={skipIntervalPhase}
                  aria-label="Next interval phase"
                >
                  <SkipForward className="size-3.5" />
                </Button>
              )}

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={resetTimer}
              aria-label="Reset interval timer"
            >
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Log cardio form */}
      <section className="border border-rule p-4">
        <h2 className="mb-4 text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Log cardio
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 @xl/cardio:grid-cols-2 @3xl/cardio:grid-cols-3">
            <div className="min-w-0 @xl/cardio:col-span-2 @3xl/cardio:col-span-1">
              <label htmlFor="cardio-activity" className="signal-label mb-2 block">
                Activity
              </label>
              <input
                id="cardio-activity"
                type="text"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className={CONTROL_CLASS}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="cardio-minutes" className="signal-label mb-2 block">
                Minutes
              </label>
              <input
                id="cardio-minutes"
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                value={minutesInput}
                onChange={(e) => setMinutesInput(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="cardio-avghr" className="signal-label mb-2 block">
                Avg HR (bpm)
              </label>
              <input
                id="cardio-avghr"
                type="number"
                min={30}
                max={240}
                inputMode="numeric"
                placeholder={zone ? `${zone.minBpm}–${zone.maxBpm}` : "optional"}
                value={avgHrInput}
                onChange={(e) => setAvgHrInput(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="cardio-peakhr" className="signal-label mb-2 block">
                Peak HR (bpm)
              </label>
              <input
                id="cardio-peakhr"
                type="number"
                min={30}
                max={240}
                inputMode="numeric"
                placeholder="optional"
                value={peakHrInput}
                onChange={(e) => setPeakHrInput(e.target.value)}
                className={`${CONTROL_CLASS} data`}
              />
            </div>

            {planDay === 6 && (
              <>
                <div className="min-w-0">
                  <label htmlFor="cardio-rounds" className="signal-label mb-2 block">
                    Rounds
                  </label>
                  <input
                    id="cardio-rounds"
                    type="number"
                    min={1}
                    max={50}
                    inputMode="numeric"
                    placeholder="6–12"
                    value={roundsInput}
                    onChange={(e) => setRoundsInput(e.target.value)}
                    className={`${CONTROL_CLASS} data`}
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="cardio-mile" className="signal-label mb-2 block">
                    Mile time (mm:ss)
                  </label>
                  <input
                    id="cardio-mile"
                    type="text"
                    placeholder="e.g. 7:15"
                    value={mileInput}
                    onChange={(e) => setMileInput(e.target.value)}
                    className={`${CONTROL_CLASS} data`}
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="min-h-5">
              {error && <p className="text-[13px] text-destructive">{error}</p>}
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Logging…" : "Log cardio"}
            </Button>
          </div>
        </form>
      </section>

      {/* Logged cardio rows */}
      {cardioLogs.length > 0 && (
        <section className="border-t border-rule">
          <div className="signal-label border-b border-rule px-3 py-2.5">
            Logged cardio / {String(cardioLogs.length).padStart(2, "0")}
          </div>
          {cardioLogs.map((entry) => (
            <div
              key={entry._id}
              className="flex min-h-11 flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">{entry.activity}</p>
                <p className="data text-[12px] text-muted-foreground">
                  {formatClockTime(entry.at, timeZone)} · {entry.minutes} MIN
                  {entry.avgHr !== undefined ? ` · AVG ${entry.avgHr} BPM` : ""}
                  {entry.peakHr !== undefined ? ` · PEAK ${entry.peakHr} BPM` : ""}
                  {entry.rounds !== undefined ? ` · ${entry.rounds} ROUNDS` : ""}
                  {entry.mileSeconds !== undefined
                    ? ` · MILE ${formatMileSeconds(entry.mileSeconds)}`
                    : ""}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${entry.activity}`}
                onClick={() => removeCardio({ id: entry._id })}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
