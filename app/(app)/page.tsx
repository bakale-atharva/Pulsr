"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  SignalBand,
  StageGauge,
  type FigureFact,
  type StageStatus,
} from "@/components/datamatics";
import { TargetRows } from "@/components/target-rows";
import { QuickLogPanel } from "@/components/today/quick-log-panel";
import { formatShortDate, todayIn } from "@/lib/dates";
import { calculateEnergyTargets } from "@/lib/health/energy";
import { formatDurationMinutes } from "@/lib/health/sleep-reference";
import {
  formatPlanPositionKey,
  type SessionDisplayStatus,
} from "@/lib/training/schedule";
import { filledGlasses } from "@/lib/water";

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

function TodaySkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading today</span>
      <div aria-hidden>
        <div className="px-3 pt-6 @3xl/main:px-6 @3xl/main:pt-8">
          <div className="h-12 w-48 rounded-[2px] bg-muted @md/main:h-16" />
          <div className="mt-6 h-16 border-y border-rule bg-muted/40" />
        </div>
        <div className="mt-8 grid grid-cols-2 border-y border-rule @3xl/main:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div
              key={cell}
              className="space-y-3 border-b border-r border-rule px-3 py-4 @xl/main:px-6"
            >
              <div className="h-2.5 w-16 rounded-[2px] bg-muted" />
              <div className="h-6 w-24 rounded-[2px] bg-muted" />
            </div>
          ))}
        </div>
        <div className="mt-8 px-3 @3xl/main:px-6">
          <div className="h-28 w-full rounded-[2px] bg-muted" />
        </div>
      </div>
    </div>
  );
}

export default function TodayPage() {
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (profile === undefined) {
    return <TodaySkeleton />;
  }

  if (profile === null) {
    return (
      <div className="pb-12">
        <PageHeader title="Today" />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Set up your profile"
            body="Pulsr needs your stats before it can calculate calorie targets and heart-rate zones."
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

  return <TodayBoard profile={profile} />;
}

function TodayBoard({ profile }: { profile: Doc<"profiles"> }) {
  const today = todayIn(profile.timeZone);
  const overview = useQuery(api.today.overview, { today });

  if (overview === undefined) {
    return <TodaySkeleton />;
  }

  const energy = calculateEnergyTargets({
    weightKg: profile.weightKg,
    bodyFatPct: profile.bodyFatPct,
    surplusMin: profile.surplusMin,
    surplusMax: profile.surplusMax,
    ...(profile.calorieOverride === undefined
      ? {}
      : { calorieOverride: profile.calorieOverride }),
  });

  const kcalLogged = overview.calories.summary.total.kcal;
  const targetMin = overview.calories.target.minKcal;
  const targetMax = overview.calories.target.maxKcal;
  const targetLabel =
    targetMin === targetMax
      ? `${targetMin.toLocaleString()} kcal`
      : `${targetMin.toLocaleString()}–${targetMax.toLocaleString()}`;

  const glasses = filledGlasses(
    overview.water.entries,
    profile.glassMl,
    profile.waterMax,
  );
  const steps = overview.vitals.todayVitals?.steps;

  const facts: FigureFact[] = [
    {
      label: `Calories · ${targetLabel}`,
      value: `${Math.round(kcalLogged ?? 0).toLocaleString()} kcal`,
    },
    {
      label: `Water · ${glasses}/${profile.waterGoal} gl`,
      value: `${overview.water.totalMl.toLocaleString()} ml`,
    },
    {
      label: "Sleep",
      value:
        overview.sleep.asleepMin !== null
          ? formatDurationMinutes(overview.sleep.asleepMin)
          : "No log",
    },
    {
      label: "Steps · 7k–10k",
      value: steps !== undefined ? steps.toLocaleString() : "No log",
    },
  ];

  const { training } = overview;
  const positionKey = formatPlanPositionKey(training.position);
  const cardioZone =
    training.daySpec && training.daySpec.category === "cardio"
      ? training.zones.find((z) => z.day === training.daySpec?.planDay) ?? null
      : null;

  return (
    <div className="pb-12">
      <PageHeader
        title="Today"
        keyValue={positionKey}
        meta={
          <>
            {formatShortDate(today)} · {overview.signalBand.totalEvents} EVENTS / 7D
            <br />
            {profile.timeZone}
          </>
        }
        signal={
          <SignalBand
            days={overview.signalBand.days}
            label={overview.signalBand.label}
          />
        }
      />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      {overview.sleep.sleepNote && (
        <div className="px-3 pt-6 @3xl/main:px-6">
          <div className="flex items-start gap-3 border border-rule px-4 py-3 text-[13.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="signal-label mr-2 text-foreground">
                Short sleep
              </span>
              <span>{overview.sleep.sleepNote.message}</span>
            </div>
          </div>
        </div>
      )}

      {training.breakGuidance.level !== "none" && (
        <div className="px-3 pt-4 @3xl/main:px-6">
          <div className="flex items-start justify-between gap-3 border border-rule px-4 py-3 text-[13.5px]">
            <div>
              <span className="signal-label mr-2 text-foreground">
                {training.breakGuidance.level === "urge"
                  ? "Week off due"
                  : "Week off window"}
              </span>
              <span>{training.breakGuidance.message}</span>
            </div>
            <Link
              href="/training"
              className="signal-label shrink-0 text-foreground underline underline-offset-4"
            >
              Manage
            </Link>
          </div>
        </div>
      )}

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Today&apos;s session
          </h2>
          <Link
            href="/training"
            className="signal-label text-muted-foreground hover:text-foreground"
          >
            Week sequence
          </Link>
        </div>

        <div className="border-y border-rule py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <StageGauge type={STATUS_TO_GAUGE[training.displayStatus]} />
                <span className="signal-label text-foreground">
                  {STATUS_LABEL[training.displayStatus]}
                </span>
                <span className="data text-[12px] text-muted-foreground">
                  {positionKey}
                </span>
              </div>

              {training.position.status === "paused" ? (
                <>
                  <p className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
                    Plan paused
                    {training.activePause
                      ? ` (${training.activePause.reason})`
                      : ""}
                  </p>
                  <p className="text-[14px] leading-6 text-muted-foreground">
                    {training.activePause
                      ? `Paused ${formatShortDate(training.activePause.startDate)}–${formatShortDate(training.activePause.endDate)}. `
                      : ""}
                    Walk 7,000–10,000 steps and recover.
                  </p>
                </>
              ) : training.position.status === "before-start" ? (
                <>
                  <p className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
                    Plan starts {formatShortDate(profile.planStartDate)}
                  </p>
                  <p className="text-[14px] leading-6 text-muted-foreground">
                    Your 7-day sequence begins on {profile.planStartDate}.
                  </p>
                </>
              ) : training.daySpec ? (
                <>
                  <p className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
                    Day {training.daySpec.planDay} · {training.daySpec.label}
                  </p>
                  <p className="text-[14px] leading-6 text-muted-foreground">
                    {training.daySpec.category === "lift" ? (
                      <>
                        {training.position.phase === 1
                          ? "Break-in phase (2×10–12, ~5 RIR)"
                          : "Real training (to failure in good form)"}
                        {" · "}
                        <span className="data text-foreground">
                          {training.workSetsLogged} work sets logged
                        </span>
                      </>
                    ) : training.daySpec.category === "cardio" ? (
                      <>
                        {cardioZone
                          ? `Target ${cardioZone.minBpm}–${cardioZone.maxBpm} bpm (${cardioZone.percentMin}–${cardioZone.percentMax}% max)`
                          : training.daySpec.description}
                        {" · "}
                        <span className="data text-foreground">
                          {training.cardioMinutesLogged} min logged
                        </span>
                      </>
                    ) : (
                      <>
                        Walk 7,000–10,000 steps ·{" "}
                        {training.daySpec.mobility
                          ? "10 min mobility"
                          : "Active recovery"}
                      </>
                    )}
                    {training.daySpec.category !== "rest" &&
                    training.daySpec.mobility
                      ? " · Mobility included"
                      : ""}
                  </p>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {training.position.status === "active" && (
                <Link
                  href={`/training/${today}`}
                  className="inverted inline-flex h-9 items-center gap-2 rounded-[2px] px-3.5 text-sm font-medium hover:opacity-85"
                >
                  <span>
                    {training.displayStatus === "in_progress"
                      ? "Continue session"
                      : training.displayStatus === "done"
                        ? "View session"
                        : "Open session"}
                  </span>
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
              <Link
                href="/training"
                className="inline-flex h-9 items-center rounded-[2px] border border-rule px-3.5 text-sm font-medium hover:border-foreground"
              >
                Overview
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="quick-log" className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Quick log
          </h2>
          <span className="signal-label">
            Water · Meal · Sleep · Steps
          </span>
        </div>
        <QuickLogPanel
          today={today}
          profile={profile}
          waterEntries={overview.water.entries}
          waterTotalMl={overview.water.totalMl}
          recipes={overview.recipes}
          todayNight={overview.sleep.todayNight}
          todayVitals={overview.vitals.todayVitals}
          todayWeight={overview.vitals.todayWeight}
        />
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Daily targets
          </h2>
          <Link
            href="/settings"
            className="signal-label text-muted-foreground hover:text-foreground"
          >
            Edit stats
          </Link>
        </div>
        <TargetRows targets={energy} />
      </section>
    </div>
  );
}
