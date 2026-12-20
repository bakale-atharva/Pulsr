"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { AlertTriangle } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  EmptyState,
  FigureStrip,
  PageHeader,
  type FigureFact,
} from "@/components/datamatics";
import { TargetRows } from "@/components/target-rows";
import { diffDays, todayIn } from "@/lib/dates";
import { calculateEnergyTargets } from "@/lib/health/energy";
import { ageOn } from "@/lib/health/heart-rate";

function TodaySkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading today</span>
      <div aria-hidden>
        <div className="px-3 pt-6 @3xl/main:px-6 @3xl/main:pt-8">
          <div className="h-12 w-48 rounded-[2px] bg-muted @md/main:h-16" />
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
          <div className="h-28 w-full max-w-xl rounded-[2px] bg-muted" />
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
  const sleepNote = useQuery(api.sleep.shortSleepGuidance, { date: today });
  const age = ageOn(profile.birthDate, today);
  const planDay = diffDays(profile.planStartDate, today) + 1;
  const energy = calculateEnergyTargets({
    weightKg: profile.weightKg,
    bodyFatPct: profile.bodyFatPct,
    surplusMin: profile.surplusMin,
    surplusMax: profile.surplusMax,
    ...(profile.calorieOverride === undefined
      ? {}
      : { calorieOverride: profile.calorieOverride }),
  });

  const facts: FigureFact[] = [
    { label: "Weight", value: `${profile.weightKg} kg` },
    { label: "Body fat", value: `${profile.bodyFatPct}%` },
    { label: "Age", value: `${age}` },
    {
      label: "Plan day",
      value: planDay > 0 ? `${planDay}` : "Starts soon",
    },
  ];

  return (
    <div className="pb-12">
      <PageHeader
        title="Today"
        meta={
          <>
            {today}
            <br />
            {profile.timeZone}
          </>
        }
      />

      <div className="mt-8">
        <FigureStrip facts={facts} />
      </div>

      {sleepNote && (
        <div className="px-3 pt-6 @3xl/main:px-6">
          <div className="flex items-start gap-3 border border-rule px-4 py-3 text-[13.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="signal-label mr-2 text-foreground">
                Short sleep
              </span>
              <span>{sleepNote.message}</span>
            </div>
          </div>
        </div>
      )}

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

      <section className="px-3 pt-8 @3xl/main:px-6">
        <h2 className="mb-4 text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Today&apos;s log
        </h2>
        <EmptyState
          title="No entries yet"
          body="Water, meals, sleep and training logging arrive in the next phases. Your targets above come straight from your saved profile."
        />
      </section>
    </div>
  );
}
