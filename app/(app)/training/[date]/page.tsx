"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, Check, Play, RotateCcw, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { EmptyState, PageHeader } from "@/components/datamatics";
import { CardioLogger } from "@/components/training/cardio-logger";
import { MobilityChecklist } from "@/components/training/mobility-checklist";
import { SetLogger } from "@/components/training/set-logger";
import { VitalsEntryPanel } from "@/components/training/vitals-entry-panel";
import { Button } from "@/components/ui/button";
import { formatShortDate, isLocalDate, weekdayShort } from "@/lib/dates";
import {
  SESSION_DURATION_TARGET_MIN,
  SESSION_DURATION_WARN_MIN,
  type CardioDayNumber,
} from "@/lib/training/plan";
import { formatPlanPositionKey } from "@/lib/training/schedule";

function SessionSkeleton() {
  return (
    <div role="status" className="animate-pulse pb-12">
      <span className="sr-only">Loading session</span>
      <div className="px-3 pt-6 @3xl/main:px-6">
        <div className="h-14 w-72 rounded-[2px] bg-muted" />
        <div className="mt-8 h-48 w-full rounded-[2px] bg-muted" />
      </div>
    </div>
  );
}

export default function TrainingDayPage() {
  const params = useParams<{ date: string }>();
  const date = params?.date ?? "";
  const profile = useQuery(api.profiles.get);
  const router = useRouter();

  useEffect(() => {
    if (profile === null) {
      router.replace("/welcome");
    }
  }, [profile, router]);

  if (!isLocalDate(date)) {
    return (
      <div className="pb-12">
        <PageHeader
          title="Session"
          breadcrumb={{ href: "/training", label: "Back to training" }}
        />
        <div className="px-3 pt-6 @3xl/main:px-6">
          <EmptyState
            title="Invalid date"
            body="Session routes use YYYY-MM-DD dates."
            action={
              <Link
                href="/training"
                className="inverted inline-flex h-9 items-center rounded-[2px] px-3.5 text-sm font-medium"
              >
                Back to training
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (profile === undefined) {
    return <SessionSkeleton />;
  }

  if (profile === null) {
    return <SessionSkeleton />;
  }

  return <TrainingDayWorkspace date={date} timeZone={profile.timeZone} />;
}

function TrainingDayWorkspace({
  date,
  timeZone,
}: {
  date: string;
  timeZone: string;
}) {
  const dayData = useQuery(api.training.day, { date });
  const startSession = useMutation(api.training.startOrResumeSession);
  const completeSession = useMutation(api.training.completeSession);
  const skipSession = useMutation(api.training.skipSession);
  const updateNotes = useMutation(api.training.updateSessionNotes);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notesDraft, setNotesDraft] = useState<{ date: string; text: string } | null>(
    null,
  );
  const [notesSaved, setNotesSaved] = useState(false);

  const sessionNotes = dayData?.session?.notes ?? "";
  const notesInput =
    notesDraft && notesDraft.date === date ? notesDraft.text : sessionNotes;

  const isRunning = dayData?.session?.status === "active";
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  if (dayData === undefined) {
    return <SessionSkeleton />;
  }

  const { position, daySpec, session, sleepNote } = dayData;
  const posKey = formatPlanPositionKey(position);

  const elapsedMin = session
    ? Math.max(
        0,
        Math.round(
          ((session.endedAt ?? nowMs) - session.startedAt) / 60_000,
        ),
      )
    : null;
  const over80Min =
    elapsedMin !== null &&
    elapsedMin > SESSION_DURATION_WARN_MIN &&
    daySpec?.category === "lift";

  const title =
    position.status === "paused"
      ? "Scheduled pause"
      : position.status === "before-start"
        ? "Before plan start"
        : daySpec?.label ?? "Session";

  const statusMeta = session
    ? session.status === "done"
      ? `DONE${elapsedMin !== null ? ` · ${elapsedMin} MIN` : ""}`
      : session.status === "skipped"
        ? "SKIPPED"
        : `ACTIVE${elapsedMin !== null ? ` · ${elapsedMin} MIN` : ""}`
    : "NOT STARTED";

  async function handleSaveNotes(event: FormEvent) {
    event.preventDefault();
    setNotesSaved(false);
    await updateNotes({
      date,
      at: Date.now(),
      notes: notesInput,
    });
    setNotesDraft(null);
    setNotesSaved(true);
  }

  return (
    <div className="pb-12">
      <PageHeader
        title={title}
        keyValue={posKey}
        breadcrumb={{ href: "/training", label: "Back to training" }}
        meta={
          <>
            {weekdayShort(date)} {formatShortDate(date)} ·{" "}
            {position.phase === 1
              ? "PHASE 1 BREAK-IN"
              : position.phase === 2
                ? "PHASE 2 REAL"
                : posKey}
            <br />
            {statusMeta}
          </>
        }
        actions={
          position.status === "active" && (
            <div className="flex flex-wrap items-center gap-2">
              {(!session || session.status === "skipped") && (
                <Button
                  type="button"
                  onClick={() =>
                    startSession({ date, startedAt: Date.now() })
                  }
                >
                  <Play className="size-3.5" />
                  {session ? "Reopen" : "Start session"}
                </Button>
              )}

              {session?.status === "done" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    startSession({ date, startedAt: Date.now() })
                  }
                >
                  <RotateCcw className="size-3.5" />
                  Reopen
                </Button>
              )}

              {(!session || session.status === "active") && (
                <>
                  <Button
                    type="button"
                    onClick={() =>
                      completeSession({ date, endedAt: Date.now() })
                    }
                  >
                    <Check className="size-3.5" />
                    Complete session
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => skipSession({ date, at: Date.now() })}
                  >
                    <X className="size-3.5" />
                    Skip
                  </Button>
                </>
              )}
            </div>
          )
        }
      />

      <div className="space-y-6 px-3 pt-6 @3xl/main:px-6">
        {sleepNote && (
          <div className="flex items-start gap-3 border border-rule px-4 py-3 text-[13.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="signal-label mr-2 text-foreground">
                Short sleep
              </span>
              <span>{sleepNote.message}</span>
            </div>
          </div>
        )}

        {over80Min && (
          <div className="flex items-start gap-3 border border-destructive px-4 py-3 text-[13.5px] text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="signal-label mr-2 text-destructive">
                {elapsedMin} min elapsed
              </span>
              <span>
                Target session length is ~{SESSION_DURATION_TARGET_MIN} min.
                Past {SESSION_DURATION_WARN_MIN} min, fatigue can outpace
                recovery — finish up soon.
              </span>
            </div>
          </div>
        )}

        {position.status !== "active" && (
          <EmptyState
            title={
              position.status === "paused"
                ? "This date is paused"
                : "Before plan start"
            }
            body={
              position.status === "paused"
                ? "No lifting or cardio is scheduled during a pause. Your sequence resumes cleanly afterward."
                : "Your training plan begins on your profile start date. You can still log steps, heart rate, and body weight below."
            }
          />
        )}

        {position.status === "active" && daySpec && (
          <>
            {daySpec.category === "lift" && (
              <SetLogger
                date={date}
                phase={position.phase}
                items={dayData.exercisesWithProgression}
              />
            )}

            {daySpec.category === "cardio" && (
              <CardioLogger
                date={date}
                timeZone={timeZone}
                planDay={daySpec.planDay as CardioDayNumber}
                phase={position.phase}
                age={dayData.age}
                zones={dayData.zones}
                cardioLogs={dayData.cardioLogs}
              />
            )}

            {daySpec.category === "rest" && (
              <section className="border border-rule p-4">
                <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
                  Rest, walk only
                </h2>
                <p className="mt-1 text-[14px] leading-6 text-muted-foreground">
                  No resistance training or hard cardio today. Walk 7,000–10,000
                  steps (5–30 min after meals), break up long sits every 30 min
                  or do seated calf raises, and complete the 10-minute mobility
                  checklist below.
                </p>
              </section>
            )}

            {daySpec.mobility && (
              <MobilityChecklist
                date={date}
                completedIds={session?.mobility ?? []}
                recommendedToday
              />
            )}

            {/* Session notes */}
            <section className="border border-rule p-4">
              <form onSubmit={handleSaveNotes} className="space-y-3">
                <label htmlFor="session-notes" className="signal-label block">
                  Session notes (form, sleep, energy)
                </label>
                <textarea
                  id="session-notes"
                  rows={2}
                  value={notesInput}
                  onChange={(e) => {
                    setNotesSaved(false);
                    setNotesDraft({ date, text: e.target.value });
                  }}
                  placeholder="How did the session feel?"
                  className="w-full rounded-[2px] border border-input bg-popover px-3 py-2 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none dark:bg-input/30"
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="data text-[12px] text-muted-foreground">
                    {notesSaved ? "Notes saved" : ""}
                  </span>
                  <Button type="submit" variant="outline" size="sm">
                    Save notes
                  </Button>
                </div>
              </form>
            </section>
          </>
        )}

        {/* Daily vitals & body weight */}
        <VitalsEntryPanel date={date} />
      </div>
    </div>
  );
}
