"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { OptimisticLocalStore } from "convex/browser";
import { addDays, todayIn } from "@/lib/dates";
import {
  entryIndexForGlass,
  filledGlasses,
  formatClockTime,
  goalReached,
  totalMlOf,
} from "@/lib/water";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  type FigureFact,
} from "@/components/datamatics";
import { HeatmapFigure, type HeatmapRow } from "@/components/charts/heatmap";
import type { Doc } from "@/convex/_generated/dataModel";

type ProfileDoc = {
  userId: string;
  timeZone: string;
  glassMl: number;
  waterGoal: number;
  waterMax: number;
};

type WaterEntryDoc = Doc<"waterEntries">;

type WaterRangeArgs = { startDate: string; endDate: string };

/** Applies an optimistic delta to the cached `water.range` rows. */
function patchRangeRow(
  localStore: OptimisticLocalStore,
  rangeArgs: WaterRangeArgs,
  date: string,
  totalMlDelta: number,
  countDelta: number,
): void {
  const current = localStore.getQuery(api.water.range, rangeArgs);
  if (current === undefined) return;
  const rows = current.map((row) =>
    row.date === date
      ? { ...row, totalMl: row.totalMl + totalMlDelta, count: row.count + countDelta }
      : row,
  );
  localStore.setQuery(api.water.range, rangeArgs, rows);
}

function WaterSkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading water</span>
      <div className="px-3 pt-6 @3xl/main:px-6">
        <div className="h-16 w-64 rounded-[2px] bg-muted" />
        <div className="mt-8 grid grid-cols-2 border-y border-rule @3xl/main:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="border-b border-r border-rule px-3 py-4" />
          ))}
        </div>
      </div>
    </div>
  );
}

function SetUpProfile() {
  return (
    <div className="pb-12">
      <PageHeader title="Water" />
      <div className="px-3 pt-6 @3xl/main:px-6">
        <EmptyState
          title="Set up your profile"
          body="Pulsr needs your water settings before logging water."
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

export default function WaterPage() {
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (profile === undefined) {
    return <WaterSkeleton />;
  }
  if (profile === null) {
    return <SetUpProfile />;
  }
  return <WaterBoard profile={profile} />;
}

function WaterBoard({ profile }: { profile: ProfileDoc }) {
  const today = todayIn(profile.timeZone);
  const day = useQuery(api.water.day, { date: today });
  const rangeArgs = {
    startDate: addDays(today, -27),
    endDate: today,
  };
  const range = useQuery(api.water.range, rangeArgs);

  const addGlass = useMutation(api.water.add).withOptimisticUpdate(
    (localStore, args) => {
      const current = localStore.getQuery(api.water.day, { date: today });
      if (current === undefined) return;
      const optimistic: WaterEntryDoc = {
        _id: `temp-${args.at}` as WaterEntryDoc["_id"],
        _creationTime: args.at,
        userId: profile.userId,
        date: today,
        at: args.at,
        ml: args.ml,
      };
      localStore.setQuery(api.water.day, { date: today }, [
        ...current,
        optimistic,
      ]);
      patchRangeRow(localStore, rangeArgs, today, args.ml, 1);
    },
  );

  const removeEntry = useMutation(api.water.remove).withOptimisticUpdate(
    (localStore, args) => {
      const current = localStore.getQuery(api.water.day, { date: today });
      if (current === undefined) return;
      localStore.setQuery(api.water.day, { date: today }, current.filter((entry) => entry._id !== args.id));
      const removed = current.find((entry) => entry._id === args.id);
      if (removed) {
        patchRangeRow(localStore, rangeArgs, removed.date, -removed.ml, -1);
      }
    },
  );

  const undoLast = useMutation(api.water.undoLast).withOptimisticUpdate(
    (localStore, args) => {
      const current = localStore.getQuery(api.water.day, { date: args.date });
      if (current === undefined || current.length === 0) return;
      const latest = current[current.length - 1];
      localStore.setQuery(
        api.water.day,
        { date: args.date },
        current.filter((entry) => entry._id !== latest._id),
      );
      patchRangeRow(localStore, rangeArgs, args.date, -latest.ml, -1);
    },
  );

  if (day === undefined || range === undefined) {
    return <WaterSkeleton />;
  }

  const dayEntries: WaterEntryDoc[] = day;
  const rangeRows: HeatmapRow[] = range.map((row) => ({
    date: row.date,
    totalMl: row.totalMl,
    count: row.count,
  }));

  const totalMl = totalMlOf(dayEntries);
  const glasses = filledGlasses(dayEntries, profile.glassMl, profile.waterMax);
  const goalMl = profile.waterGoal * profile.glassMl;
  const goalMet = goalReached(totalMl, profile.waterGoal, profile.glassMl);

  const facts: FigureFact[] = [
    { label: "Goal", value: `${profile.waterGoal} GLASSES` },
    { label: "Total", value: `${totalMl} ML` },
    { label: "Glasses", value: `${glasses}/${profile.waterMax}` },
    { label: "Today", value: today },
  ];

  return (
    <div className="pb-12">
      <PageHeader title="Water" keyValue={today} />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Glasses
          </h2>
          <p className="data text-[12px] leading-5 text-muted-foreground">
            {totalMl} ML · {goalMet ? "Goal met" : "Goal not met"} at {goalMl} ML
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: profile.waterMax }, (_, index) => {
            const glassNo = index + 1;
            const on = totalMl >= glassNo * profile.glassMl;
            return (
              <button
                key={glassNo}
                type="button"
                onClick={() => {
                  if (totalMl < glassNo * profile.glassMl) {
                    addGlass({ at: Date.now(), ml: profile.glassMl });
                    return;
                  }
                  const index = entryIndexForGlass(dayEntries, profile.glassMl, glassNo);
                  const entry = dayEntries[index];
                  if (entry) {
                    removeEntry({ id: entry._id });
                  }
                }}
                aria-pressed={on}
                aria-label={`Glass ${glassNo}`}
                className={
                  on
                    ? "inverted data flex size-9 shrink-0 items-center justify-center border border-rule text-[12px] font-medium"
                    : "data flex size-9 shrink-0 items-center justify-center border border-rule text-[12px] text-muted-foreground hover:border-foreground hover:text-foreground"
                }
              >
                {glassNo}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] leading-5 text-muted-foreground">
          Tap a glass to add it, tap a filled glass to remove it.
        </p>
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Today&apos;s entries
          </h2>
          <button
            type="button"
            onClick={() => undoLast({ date: today })}
            className="data h-8 border border-rule px-3 text-[12px] text-muted-foreground hover:border-foreground hover:text-foreground"
          >
            Undo
          </button>
        </div>
        {dayEntries.length === 0 ? (
          <EmptyState
            title="No entries yet"
            body="Tap a glass to log your first drink for today."
          />
        ) : (
          <div className="flex flex-col">
            {dayEntries.map((entry) => (
              <div
                key={entry._id}
                className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-border px-3 hover:bg-tile @3xl/main:px-6"
              >
                <span className="data text-[12px] leading-5 text-muted-foreground">
                  {formatClockTime(entry.at, profile.timeZone)}
                </span>
                <span className="data text-[12px] leading-5">
                  {entry.ml} ml
                </span>
                <button
                  type="button"
                  onClick={() => removeEntry({ id: entry._id })}
                  className="data h-8 border border-rule px-3 text-[12px] text-muted-foreground hover:border-foreground hover:text-foreground"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="px-3 pt-8 @3xl/main:px-6">
        <h2 className="mb-4 text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Water consistency
        </h2>
        <HeatmapFigure rows={rangeRows} />
      </section>
    </div>
  );
}
