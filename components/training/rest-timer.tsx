"use client";

import { useEffect, useState } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

const PRESETS = [
  { label: "60s", seconds: 60 },
  { label: "90s", seconds: 90 },
  { label: "2m", seconds: 120 },
  { label: "3m", seconds: 180 },
  { label: "4m", seconds: 240 },
  { label: "5m", seconds: 300 },
] as const;

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export type RestTrigger = {
  key: number;
  seconds: number;
  label: string;
};

export function RestTimer({ trigger }: { trigger: RestTrigger | null }) {
  return <RestTimerInner key={trigger?.key ?? 0} trigger={trigger} />;
}

function RestTimerInner({ trigger }: { trigger: RestTrigger | null }) {
  const [durationSec, setDurationSec] = useState(trigger?.seconds ?? 180);
  const [remainingSec, setRemainingSec] = useState(trigger?.seconds ?? 180);
  const [running, setRunning] = useState(Boolean(trigger));
  const contextLabel =
    trigger?.label ?? "Compound 3–5m · Isolation 90s–3m";

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const done = remainingSec === 0;

  return (
    <section
      aria-label="Rest timer"
      className="@container/timer border border-rule bg-background p-3 @xl/main:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="signal-label text-foreground">Rest timer</span>
            {done && (
              <span
                role="status"
                className="inverted data px-1.5 py-0.5 text-[11px] font-medium uppercase"
              >
                Rest complete
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-[12px] text-muted-foreground">
            {contextLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            aria-live="off"
            className="data min-w-[74px] text-right text-[24px] leading-none tracking-[-0.02em]"
          >
            {formatMmSs(remainingSec)}
          </span>
          <Button
            type="button"
            variant={running ? "outline" : "default"}
            size="sm"
            onClick={() => {
              if (done) {
                setRemainingSec(durationSec);
                setRunning(true);
              } else {
                setRunning((prev) => !prev);
              }
            }}
            aria-label={running ? "Pause rest timer" : "Start rest timer"}
          >
            {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {running ? "Pause" : done ? "Restart" : "Start"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => {
              setRunning(false);
              setRemainingSec(durationSec);
            }}
            aria-label="Reset rest timer"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
        {PRESETS.map((preset) => {
          const active = durationSec === preset.seconds;
          return (
            <button
              key={preset.seconds}
              type="button"
              onClick={() => {
                setDurationSec(preset.seconds);
                setRemainingSec(preset.seconds);
                setRunning(false);
              }}
              className={`data h-8 border px-2.5 text-[12px] ${
                active
                  ? "inverted border-foreground"
                  : "border-rule text-muted-foreground hover:border-foreground hover:text-foreground"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
