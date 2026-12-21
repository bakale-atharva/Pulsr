"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  ROW_MUTED,
  TABLE,
  TABLE_HEAD,
  TABLE_ROW,
  type FigureFact,
} from "@/components/datamatics";
import {
  BedtimeRegularityChart,
  SleepStagesTrendChart,
} from "@/components/sleep/sleep-charts";
import { SleepEntryForm } from "@/components/sleep/sleep-entry-form";
import { SleepHypnogram } from "@/components/sleep/sleep-hypnogram";
import { Button } from "@/components/ui/button";
import { formatShortDate, todayIn, weekdayShort } from "@/lib/dates";
import {
  SLEEP_ESTIMATE_DISCLAIMER,
  SLEEP_REFERENCES,
  computeAsleepMinutes,
  computeStagePercentages,
  epochMsToLocalDateTime,
  estimateSleepCycles,
  formatDurationMinutes,
} from "@/lib/health/sleep-reference";

function SleepSkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading sleep</span>
      <div className="px-3 pt-6 @3xl/main:px-6">
        <div className="h-16 w-52 rounded-[2px] bg-muted" />
        <div className="mt-8 grid grid-cols-2 border-y border-rule @3xl/main:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="h-24 border-b border-r border-rule" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SleepPage() {
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (profile === undefined) {
    return <SleepSkeleton />;
  }

  if (profile === null) {
    return (
      <div className="pb-12">
        <PageHeader title="Sleep" />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Set up your profile"
            body="Pulsr needs your timezone before logging sleep nights."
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

  return <SleepBoard profile={profile} />;
}

function SleepBoard({ profile }: { profile: Doc<"profiles"> }) {
  const today = todayIn(profile.timeZone);
  const [windowDays, setWindowDays] = useState<14 | 30>(14);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );
  const [formState, setFormState] = useState<{
    open: boolean;
    mode: "new" | "edit";
    nonce: number;
  }>({ open: false, mode: "new", nonce: 0 });

  const overview = useQuery(api.sleep.overview, {
    today,
    windowDays,
    ...(selectedDate ? { selectedDate } : {}),
  });
  const removeNight = useMutation(api.sleep.remove);

  if (overview === undefined) {
    return <SleepSkeleton />;
  }

  const night = overview.selectedNight;
  const pcts = night ? computeStagePercentages(night) : null;
  const estCycles = pcts ? estimateSleepCycles(pcts.asleepMin) : null;

  const facts: FigureFact[] = [
    {
      label: "Asleep",
      value: pcts ? formatDurationMinutes(pcts.asleepMin).toUpperCase() : "—",
    },
    {
      label: "Deep",
      value:
        night && pcts && pcts.deepPct !== null
          ? `${pcts.deepPct}% · ${night.deepMin}M`
          : "—",
    },
    {
      label: "REM",
      value:
        night && pcts && pcts.remPct !== null
          ? `${pcts.remPct}% · ${night.remMin}M`
          : "—",
    },
    {
      label: "Wakeups",
      value: night
        ? `${night.wakeups} · AVG ${overview.avg14Wakeups ?? "—"}`
        : "—",
    },
  ];

  const editingNight =
    formState.open && formState.mode === "edit" ? night : null;

  function openNewNightForm() {
    setFormState((prev) => ({
      open: true,
      mode: "new",
      nonce: prev.nonce + 1,
    }));
  }

  function openEditNightForm(targetDate?: string) {
    if (targetDate) {
      setSelectedDate(targetDate);
    }
    setFormState((prev) => ({
      open: true,
      mode: "edit",
      nonce: prev.nonce + 1,
    }));
  }

  function referenceActualValue(id: string): string {
    if (!night || !pcts) return "—";
    switch (id) {
      case "total-sleep":
        return formatDurationMinutes(pcts.asleepMin);
      case "deep":
        return pcts.deepPct !== null
          ? `${pcts.deepPct}% (${night.deepMin} min)`
          : "—";
      case "rem":
        return pcts.remPct !== null
          ? `${pcts.remPct}% (${night.remMin} min)`
          : "—";
      case "light":
        return pcts.lightPct !== null
          ? `${pcts.lightPct}% (${night.lightMin} min)`
          : "—";
      case "cycles":
        return estCycles !== null ? `~${estCycles} est.` : "—";
      case "timing":
        return night.segments.length > 0
          ? `${night.segments.length} segments`
          : "No timeline";
      case "wakeups":
        return overview?.avg14Wakeups !== null && overview
          ? `${night.wakeups} (14d avg ${overview.avg14Wakeups})`
          : `${night.wakeups}`;
      default:
        return "—";
    }
  }

  return (
    <div className="pb-12">
      <PageHeader
        title="Sleep"
        keyValue={night ? night.date : "NO DATA"}
        meta={
          night && pcts ? (
            <>
              {epochMsToLocalDateTime(night.startAt, profile.timeZone).time}–
              {epochMsToLocalDateTime(night.endAt, profile.timeZone).time} ·{" "}
              {formatDurationMinutes(pcts.asleepMin).toUpperCase()}
              <br />
              EST. {estCycles} CYCLES · {night.awakeMin}M AWAKE
            </>
          ) : (
            <>
              {formatShortDate(today)}
              <br />
              {profile.timeZone}
            </>
          )
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {night && (
              <Button
                type="button"
                variant="outline"
                onClick={() => openEditNightForm(night.date)}
              >
                <Pencil className="size-3.5" aria-hidden />
                Edit night
              </Button>
            )}
            <Button type="button" onClick={openNewNightForm}>
              <Plus className="size-4" aria-hidden />
              Log night
            </Button>
          </div>
        }
      />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      {/* Short-sleep rule (section 6.7) */}
      {overview.sleepNote && (
        <div className="px-3 pt-6 @3xl/main:px-6">
          <div className="flex items-start gap-3 border border-rule px-4 py-3 text-[13.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="signal-label mr-2 text-foreground">
                Short sleep
              </span>
              <span>{overview.sleepNote.message}</span>
            </div>
          </div>
        </div>
      )}

      {/* Entry & segment editor */}
      {formState.open && (
        <section className="px-3 pt-8 @3xl/main:px-6">
          <SleepEntryForm
            key={`${editingNight?._id ?? "new"}-${formState.nonce}`}
            today={today}
            timeZone={profile.timeZone}
            editingNight={editingNight}
            onSaved={(savedDate) => {
              setSelectedDate(savedDate);
              setFormState((prev) => ({ ...prev, open: false }));
            }}
            onCancel={() =>
              setFormState((prev) => ({ ...prev, open: false }))
            }
          />
        </section>
      )}

      {/* Hypnogram */}
      <section className="px-3 pt-8 @3xl/main:px-6">
        <SleepHypnogram
          night={night}
          timeZone={profile.timeZone}
          onAddSegments={() =>
            night ? openEditNightForm(night.date) : openNewNightForm()
          }
        />
      </section>

      {/* Typical ranges with sources (section 7) */}
      <section className="pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 pb-3 @3xl/main:px-6">
          <div>
            <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
              Typical ranges &amp; references
            </h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {SLEEP_ESTIMATE_DISCLAIMER}
            </p>
          </div>
          <span className="data text-[11px] text-muted-foreground uppercase">
            % of time asleep (excludes awake)
          </span>
        </div>

        <div className={TABLE}>
          <div
            className={`${TABLE_HEAD} grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 @xl/main:grid-cols-[170px_180px_minmax(0,1fr)_150px_auto] @xl/main:gap-4`}
          >
            <span>Metric</span>
            <span className="hidden @xl/main:block">Reference</span>
            <span className="hidden @xl/main:block">Context</span>
            <span className="text-right">Selected night</span>
            <span className="text-right">Source</span>
          </div>

          {SLEEP_REFERENCES.map((ref) => (
            <div
              key={ref.id}
              className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-border px-3 py-2 @xl/main:min-h-10 @xl/main:grid-cols-[170px_180px_minmax(0,1fr)_150px_auto] @xl/main:gap-4 @3xl/main:px-6"
            >
              <span className="text-[14px] font-medium">{ref.label}</span>
              <span className="data hidden text-[12px] @xl/main:block">
                {ref.value}
              </span>
              <span className="hidden truncate text-[13px] text-muted-foreground @xl/main:block">
                {ref.note}
              </span>
              <span className="data text-right text-[12px]">
                {referenceActualValue(ref.id)}
              </span>
              <a
                href={ref.source.url}
                target="_blank"
                rel="noreferrer"
                className="data inline-flex items-center justify-end gap-1 text-[11px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {ref.source.name}
                <ArrowUpRight className="size-3" aria-hidden />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 14 / 30-night trends & bedtime regularity */}
      <section className="space-y-6 px-3 @3xl/main:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <div>
            <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
              Trends &amp; bedtime regularity
            </h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Stacked time asleep per night and bedtime timing across midnight.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Trend window"
            className="flex border border-rule"
          >
            {([14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                role="radio"
                aria-checked={windowDays === days}
                onClick={() => setWindowDays(days)}
                className={`data h-8 px-3 text-[12px] uppercase ${
                  windowDays === days
                    ? "inverted"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 @3xl/main:grid-cols-2">
          <SleepStagesTrendChart
            today={today}
            windowDays={windowDays}
            nights={overview.windowNights}
          />
          <BedtimeRegularityChart
            windowDays={windowDays}
            nights={overview.windowNights}
            timeZone={profile.timeZone}
          />
        </div>
      </section>

      {/* Logged nights list */}
      <section className="pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 pb-3 @3xl/main:px-6">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Logged nights ({String(overview.recentNights.length).padStart(2, "0")})
          </h2>
          <span className="data text-[11px] text-muted-foreground uppercase">
            Select a night to inspect or edit
          </span>
        </div>

        {overview.recentNights.length === 0 ? (
          <div className="px-3 @3xl/main:px-6">
            <EmptyState
              title="No nights logged yet"
              body="Use Log night above to record your sleep times, stage totals, and optional timeline segments."
              action={
                <Button type="button" onClick={openNewNightForm}>
                  <Plus className="size-4" aria-hidden />
                  Log night
                </Button>
              }
            />
          </div>
        ) : (
          <div className={TABLE}>
            <div
              className={`${TABLE_HEAD} grid grid-cols-[minmax(110px,auto)_minmax(0,1fr)_auto] gap-3 @xl/main:grid-cols-[120px_115px_95px_minmax(0,1fr)_80px_auto] @xl/main:gap-4`}
            >
              <span>Waking date</span>
              <span className="hidden @xl/main:block">Window</span>
              <span>Asleep</span>
              <span className="hidden @xl/main:block">Stages (D / R / L)</span>
              <span className="hidden @xl/main:block">Wakeups</span>
              <span className="text-right">Actions</span>
            </div>

            {overview.recentNights.map((row) => {
              const rowAsleep = computeAsleepMinutes(row);
              const rowStart = epochMsToLocalDateTime(
                row.startAt,
                profile.timeZone,
              ).time;
              const rowEnd = epochMsToLocalDateTime(
                row.endAt,
                profile.timeZone,
              ).time;
              const isSelected = night?._id === row._id;

              return (
                <div
                  key={row._id}
                  onClick={() => setSelectedDate(row.date)}
                  className={`${TABLE_ROW} grid min-h-11 cursor-pointer grid-cols-[minmax(110px,auto)_minmax(0,1fr)_auto] gap-3 py-2 @xl/main:min-h-10 @xl/main:grid-cols-[120px_115px_95px_minmax(0,1fr)_80px_auto] @xl/main:gap-4 ${
                    isSelected ? "bg-tile" : ""
                  }`}
                >
                  <span className="data flex items-center gap-2 text-[12px]">
                    <span>
                      {weekdayShort(row.date)} {formatShortDate(row.date)}
                    </span>
                    {isSelected && (
                      <span className="inverted px-1 py-0.5 text-[9px] font-medium">
                        VIEW
                      </span>
                    )}
                  </span>

                  <span
                    className={`data hidden text-[12px] @xl/main:block ${ROW_MUTED}`}
                  >
                    {rowStart}–{rowEnd}
                  </span>

                  <span className="data text-[12px]">
                    {formatDurationMinutes(rowAsleep)}
                  </span>

                  <span
                    className={`data hidden truncate text-[12px] @xl/main:block ${ROW_MUTED}`}
                  >
                    {row.deepMin}m · {row.remMin}m · {row.lightMin}m
                    {row.segments.length > 0
                      ? ` (${row.segments.length} seg)`
                      : ""}
                  </span>

                  <span
                    className={`data hidden text-[12px] @xl/main:block ${ROW_MUTED}`}
                  >
                    {row.wakeups}
                  </span>

                  <div
                    className="flex items-center justify-end gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit night ${row.date}`}
                      onClick={() => openEditNightForm(row.date)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete night ${row.date}`}
                      onClick={async () => {
                        await removeNight({ id: row._id });
                        if (selectedDate === row.date) {
                          setSelectedDate(undefined);
                        }
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
