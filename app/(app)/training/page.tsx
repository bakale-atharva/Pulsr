"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, ArrowRight, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  ROW_MUTED,
  StageGauge,
  TABLE,
  TABLE_HEAD,
  TABLE_ROW,
  type FigureFact,
  type StageStatus,
} from "@/components/datamatics";
import {
  BodyWeightChart,
  ExerciseRepsChart,
  HeartRateTrendChart,
  StepsChart,
  TrainingConsistencyHeatmap,
} from "@/components/training/training-charts";
import { VitalsEntryPanel } from "@/components/training/vitals-entry-panel";
import { Button } from "@/components/ui/button";
import { addDays, formatShortDate, todayIn, weekdayShort } from "@/lib/dates";
import {
  formatPlanPositionKey,
  type PlanPauseReason,
  type SessionDisplayStatus,
} from "@/lib/training/schedule";
import { historyStart } from "@/lib/water-history";

const STATUS_TO_GAUGE: Record<SessionDisplayStatus, StageStatus> = {
  rest: "backlog",
  planned: "unstarted",
  in_progress: "started",
  done: "completed",
  missed: "canceled",
};

const STATUS_LABEL: Record<SessionDisplayStatus, string> = {
  rest: "REST",
  planned: "PLANNED",
  in_progress: "IN PROGRESS",
  done: "DONE",
  missed: "MISSED",
};

function TrainingSkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading training</span>
      <div className="px-3 pt-6 @3xl/main:px-6">
        <div className="h-16 w-64 rounded-[2px] bg-muted" />
        <div className="mt-8 grid grid-cols-2 border-y border-rule @3xl/main:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="h-24 border-b border-r border-rule" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TrainingPage() {
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (profile === undefined) {
    return <TrainingSkeleton />;
  }

  if (profile === null) {
    return (
      <div className="pb-12">
        <PageHeader title="Training" />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Set up your profile"
            body="Pulsr needs your start date and stats before building your 7-day training sequence."
            action={
              <Link
                href="/welcome"
                className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
              >
                Start setup
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return <TrainingBoard profile={profile} />;
}

function TrainingBoard({ profile }: { profile: Doc<"profiles"> }) {
  const today = todayIn(profile.timeZone);
  const [vitalsDate, setVitalsDate] = useState(today);
  const [chartWindow, setChartWindow] = useState<30 | 90 | 180>(30);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseStart, setPauseStart] = useState(today);
  const [pauseEnd, setPauseEnd] = useState(addDays(today, 6));
  const [pauseReason, setPauseReason] = useState<PlanPauseReason>("deload");
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [pauseSaving, setPauseSaving] = useState(false);

  const overview = useQuery(api.training.overview, { today });
  const heatmapStart = historyStart(today, 26);
  const history = useQuery(api.training.history, {
    startDate: heatmapStart,
    endDate: today,
    today,
  });
  const vitalsRangeStart = addDays(today, -(chartWindow - 1));
  const vitalsRange = useQuery(api.vitals.range, {
    startDate: vitalsRangeStart,
    endDate: today,
  });

  const addPause = useMutation(api.training.addPause);
  const removePause = useMutation(api.training.removePause);
  const skipSession = useMutation(api.training.skipSession);

  if (
    overview === undefined ||
    history === undefined ||
    vitalsRange === undefined
  ) {
    return <TrainingSkeleton />;
  }

  const posKey = formatPlanPositionKey(overview.todayPosition);
  const phaseText =
    overview.todayPosition.status === "active"
      ? overview.todayPosition.phase === 1
        ? "PHASE 1 · BREAK-IN"
        : "PHASE 2 · REAL TRAINING"
      : overview.todayPosition.status === "paused"
        ? "PAUSED"
        : "BEFORE START";

  const legDayMissed = overview.rows.some(
    (r) => r.isLegDay && r.displayStatus === "missed",
  );

  const facts: FigureFact[] = [
    {
      label: "Position",
      value:
        overview.todayPosition.status === "active"
          ? `W${String(overview.todayPosition.planWeek).padStart(2, "0")} · P${overview.todayPosition.phase}`
          : posKey,
    },
    {
      label: "Avg steps / wk",
      value:
        overview.weeklyCheck.avgSteps !== null
          ? overview.weeklyCheck.avgSteps.toLocaleString("en-US")
          : "—",
    },
    {
      label: "Week sessions",
      value: `${overview.weeklyCheck.sessionsDone} DONE · ${overview.weeklyCheck.sessionsMissed} MISS`,
    },
    {
      label: "Body weight",
      value: `${overview.weeklyCheck.latestWeightKg.toFixed(1)} KG`,
    },
  ];

  async function handleAddPause(event: FormEvent) {
    event.preventDefault();
    setPauseError(null);
    setPauseSaving(true);
    try {
      await addPause({
        startDate: pauseStart,
        endDate: pauseEnd,
        reason: pauseReason,
      });
      setPauseOpen(false);
    } catch (err) {
      setPauseError(
        err instanceof Error ? err.message : "Could not save pause",
      );
    } finally {
      setPauseSaving(false);
    }
  }

  async function handleScheduleWeekOff() {
    setPauseError(null);
    await addPause({
      startDate: today,
      endDate: addDays(today, 6),
      reason: "deload",
    });
  }

  return (
    <div className="pb-12">
      <PageHeader
        title="Training"
        keyValue={posKey}
        meta={
          <>
            {phaseText}
            <br />
            {formatShortDate(today)}
          </>
        }
        actions={
          <Link
            href={`/training/${today}`}
            className="inverted inline-flex h-9 items-center gap-2 rounded-[2px] px-3.5 text-sm font-medium hover:opacity-85"
          >
            {overview.todayRow?.displayStatus === "in_progress"
              ? "Resume today"
              : "Open today"}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      {/* Guidance / warnings */}
      {(overview.sleepNote ||
        overview.breakGuidance.level !== "none" ||
        legDayMissed) && (
        <div className="space-y-3 px-3 pt-6 @3xl/main:px-6">
          {overview.sleepNote && (
            <div className="flex items-start gap-3 border border-rule px-4 py-3 text-[13.5px]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <span className="signal-label mr-2 text-foreground">
                  Short sleep
                </span>
                <span>{overview.sleepNote.message}</span>
              </div>
            </div>
          )}

          {legDayMissed && (
            <div className="flex items-start gap-3 border border-destructive px-4 py-3 text-[13.5px] text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <span className="signal-label mr-2 text-destructive">
                  Leg day missed
                </span>
                <span>
                  Leg day is the most important session of the week — don&apos;t
                  reshuffle the sequence, and avoid skipping it next week.
                </span>
              </div>
            </div>
          )}

          {overview.breakGuidance.level !== "none" &&
            overview.breakGuidance.message && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border px-4 py-3 text-[13.5px] ${
                  overview.breakGuidance.level === "urge"
                    ? "border-destructive text-destructive"
                    : "border-rule"
                }`}
              >
                <div>
                  <span className="signal-label mr-2 text-foreground">
                    Week off
                  </span>
                  <span>{overview.breakGuidance.message}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleScheduleWeekOff}
                >
                  Start 7-day week off
                </Button>
              </div>
            )}
        </div>
      )}

      {/* Today & Next session */}
      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="grid grid-cols-1 border border-rule @3xl/main:grid-cols-2">
          {/* Today */}
          <div className="border-b border-rule p-4 @3xl/main:border-b-0 @3xl/main:border-r">
            <div className="flex items-center justify-between gap-3">
              <span className="signal-label">Today · {formatShortDate(today)}</span>
              {overview.todayRow && (
                <div className="flex items-center gap-2">
                  <StageGauge
                    type={STATUS_TO_GAUGE[overview.todayRow.displayStatus]}
                  />
                  <span className="data text-[11px] text-muted-foreground">
                    {STATUS_LABEL[overview.todayRow.displayStatus]}
                  </span>
                </div>
              )}
            </div>

            <h2 className="mt-3 text-[20px] leading-7 font-semibold tracking-[-0.02em]">
              {overview.todayPosition.status === "paused"
                ? "Scheduled pause"
                : overview.todayPosition.status === "before-start"
                  ? "Plan starts soon"
                  : overview.todayRow?.spec?.label ?? "Session"}
            </h2>
            <p className="mt-1 text-[13.5px] leading-5 text-muted-foreground">
              {overview.todayPosition.status === "active"
                ? overview.todayRow?.spec?.description
                : overview.todayPosition.status === "paused"
                  ? "Sequence resumes automatically after your pause ends."
                  : `Starts on ${formatShortDate(profile.planStartDate)}.`}
            </p>

            {overview.todayPosition.status === "active" &&
              overview.todayRow?.spec?.category === "cardio" && (
                <p className="data mt-2 text-[12px] text-foreground">
                  ZONE (AGE {overview.age}):{" "}
                  {(() => {
                    const z = overview.zones.find(
                      (item) => item.day === overview.todayRow?.planDay,
                    );
                    return z ? `${z.minBpm}–${z.maxBpm} BPM (${z.percentMin}–${z.percentMax}%)` : "—";
                  })()}
                </p>
              )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={`/training/${today}`}
                className="inverted inline-flex h-8 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-medium"
              >
                Open session
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              {overview.todayPosition.status === "active" &&
                overview.todayRow &&
                !overview.todayRow.spec?.isRest &&
                overview.todayRow.displayStatus === "planned" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      skipSession({ date: today, at: Date.now() })
                    }
                  >
                    Mark skipped
                  </Button>
                )}
            </div>
          </div>

          {/* Next session */}
          <div className="p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="signal-label">
                Next ·{" "}
                {overview.nextSessionRow
                  ? `${weekdayShort(overview.nextSessionRow.date)} ${formatShortDate(overview.nextSessionRow.date)}`
                  : "—"}
              </span>
              {overview.nextSessionRow?.planDay !== null &&
                overview.nextSessionRow && (
                  <span className="data text-[11px] text-muted-foreground">
                    D{overview.nextSessionRow.planDay}
                  </span>
                )}
            </div>

            <h2 className="mt-3 text-[20px] leading-7 font-semibold tracking-[-0.02em]">
              {overview.nextSessionRow?.spec?.label ?? "No upcoming session"}
            </h2>
            <p className="mt-1 text-[13.5px] leading-5 text-muted-foreground">
              {overview.nextSessionRow?.spec?.description ??
                "Check your plan start date or pauses."}
            </p>
            {overview.nextSessionRow && (
              <div className="mt-4">
                <Link
                  href={`/training/${overview.nextSessionRow.date}`}
                  className="data inline-flex h-8 items-center gap-1.5 border border-rule px-3 text-[12px] text-muted-foreground hover:border-foreground hover:text-foreground"
                >
                  Preview {formatShortDate(overview.nextSessionRow.date)}
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* This week's seven rows */}
      <section className="pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 pb-3 @3xl/main:px-6">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            This week
          </h2>
          <span className="data text-[11px] text-muted-foreground uppercase">
            Missed days stay missed · no reshuffling
          </span>
        </div>

        <div className={TABLE}>
          <div
            className={`${TABLE_HEAD} grid grid-cols-[80px_54px_minmax(0,1fr)] gap-3 @xl/main:grid-cols-[110px_56px_48px_minmax(0,1fr)_96px_auto] @xl/main:gap-4`}
          >
            <span>Date</span>
            <span>State</span>
            <span className="hidden @xl/main:block">Day</span>
            <span>Session</span>
            <span className="hidden @xl/main:block">Mobility</span>
            <span className="hidden text-right @xl/main:block">Status</span>
          </div>

          {overview.rows.map((row) => {
            const label = row.paused
              ? "Paused (week off / break)"
              : row.beforeStart
                ? "Before plan start"
                : row.spec?.label ?? "Session";

            return (
              <Link
                key={row.date}
                href={`/training/${row.date}`}
                data-row
                className={`${TABLE_ROW} grid min-h-11 grid-cols-[80px_54px_minmax(0,1fr)] gap-3 py-2 @xl/main:min-h-10 @xl/main:grid-cols-[110px_56px_48px_minmax(0,1fr)_96px_auto] @xl/main:gap-4`}
              >
                <span className={`data text-[12px] ${row.isToday ? "font-medium" : ROW_MUTED}`}>
                  {weekdayShort(row.date)} {formatShortDate(row.date)}
                </span>

                <StageGauge type={STATUS_TO_GAUGE[row.displayStatus]} />

                <span className={`data hidden text-[12px] @xl/main:block ${ROW_MUTED}`}>
                  {row.planDay !== null ? `D${row.planDay}` : "—"}
                </span>

                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`truncate text-[14px] ${
                        row.displayStatus === "done" ||
                        row.displayStatus === "missed"
                          ? ROW_MUTED
                          : ""
                      }`}
                    >
                      {label}
                    </span>
                    {row.isToday && (
                      <span className="inverted data shrink-0 px-1.5 py-0.5 text-[10px] font-medium">
                        TODAY
                      </span>
                    )}
                  </span>
                  <span className={`data mt-0.5 block text-[10px] @xl/main:hidden ${ROW_MUTED}`}>
                    {STATUS_LABEL[row.displayStatus]}
                  </span>
                </span>

                <span className={`data hidden text-[11px] @xl/main:block ${ROW_MUTED}`}>
                  {row.spec?.mobility ? "MOBILITY" : "—"}
                </span>

                <span className={`data hidden text-right text-[11px] @xl/main:block ${ROW_MUTED}`}>
                  {STATUS_LABEL[row.displayStatus]}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pauses / week off manager */}
      <section className="px-3 pb-8 @3xl/main:px-6">
        <div className="border border-rule">
          <button
            type="button"
            onClick={() => setPauseOpen((p) => !p)}
            aria-expanded={pauseOpen}
            className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-tile"
          >
            <div>
              <span className="signal-label text-foreground">
                Weeks off &amp; pauses ({String(overview.pauses.length).padStart(2, "0")})
              </span>
              <p className="mt-1 text-[13px] text-muted-foreground">
                A pause shifts all following plan days by its length. Sick pauses count as your week off.
              </p>
            </div>
            {pauseOpen ? (
              <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            )}
          </button>

          {pauseOpen && (
            <div className="space-y-4 border-t border-border p-4">
              <form
                onSubmit={handleAddPause}
                className="grid grid-cols-1 gap-3 @xl/main:grid-cols-4 @xl/main:items-end"
              >
                <div>
                  <label htmlFor="pause-start" className="signal-label mb-1.5 block">
                    Start date
                  </label>
                  <input
                    id="pause-start"
                    type="date"
                    value={pauseStart}
                    onChange={(e) => setPauseStart(e.target.value)}
                    className={`${CONTROL_CLASS} data`}
                  />
                </div>
                <div>
                  <label htmlFor="pause-end" className="signal-label mb-1.5 block">
                    End date
                  </label>
                  <input
                    id="pause-end"
                    type="date"
                    value={pauseEnd}
                    onChange={(e) => setPauseEnd(e.target.value)}
                    className={`${CONTROL_CLASS} data`}
                  />
                </div>
                <div>
                  <label htmlFor="pause-reason" className="signal-label mb-1.5 block">
                    Reason
                  </label>
                  <select
                    id="pause-reason"
                    value={pauseReason}
                    onChange={(e) =>
                      setPauseReason(e.target.value as PlanPauseReason)
                    }
                    className={CONTROL_CLASS}
                  >
                    <option value="deload">Week off (deload)</option>
                    <option value="sick">Sick</option>
                    <option value="travel">Travel</option>
                  </select>
                </div>
                <div>
                  <Button type="submit" disabled={pauseSaving} className="w-full">
                    {pauseSaving ? "Saving…" : "Add pause"}
                  </Button>
                </div>
              </form>

              {pauseError && (
                <p className="text-[13px] text-destructive">{pauseError}</p>
              )}

              {overview.pauses.length > 0 && (
                <div className="border-t border-border pt-3">
                  {overview.pauses.map((pause) => (
                    <div
                      key={pause._id}
                      className="flex min-h-10 items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"
                    >
                      <div className="data text-[12px]">
                        {formatShortDate(pause.startDate)} –{" "}
                        {formatShortDate(pause.endDate)} ·{" "}
                        <span className="text-muted-foreground uppercase">
                          {pause.reason}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove pause"
                        onClick={() => removePause({ id: pause._id })}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Steps, avg HR, body weight entry */}
      <div className="px-3 @3xl/main:px-6">
        <VitalsEntryPanel
          date={vitalsDate}
          allowDateChange
          onDateChange={setVitalsDate}
        />
      </div>

      {/* Charts */}
      <section className="space-y-6 px-3 pt-8 @3xl/main:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <div>
            <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
              Trends &amp; consistency
            </h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Consistency, steps, daily heart-rate trend, reps per exercise, and body weight.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Chart window"
            className="flex border border-rule"
          >
            {([30, 90, 180] as const).map((days) => (
              <button
                key={days}
                type="button"
                role="radio"
                aria-checked={chartWindow === days}
                onClick={() => setChartWindow(days)}
                className={`data h-8 px-3 text-[12px] uppercase ${
                  chartWindow === days
                    ? "inverted"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>

        <TrainingConsistencyHeatmap days={history.consistency} />

        <div className="grid grid-cols-1 gap-6 @3xl/main:grid-cols-2">
          <StepsChart vitals={vitalsRange.vitals} />
          <HeartRateTrendChart vitals={vitalsRange.vitals} />
          <ExerciseRepsChart exerciseSeries={history.exerciseSeries} />
          <BodyWeightChart weights={vitalsRange.weights} />
        </div>
      </section>
    </div>
  );
}
