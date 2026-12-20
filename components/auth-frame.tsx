import type { ReactNode } from "react";
import Link from "next/link";
import { Mark } from "@/components/datamatics";
import { ThemeToggle } from "@/components/theme-toggle";

const ILLUSTRATION_BARS = [
  { x: 12, w: 3, h: 22, opacity: 0.55 },
  { x: 42, w: 2, h: 34, opacity: 0.55 },
  { x: 68, w: 3, h: 48, opacity: 0.55 },
  { x: 104, w: 2, h: 30, opacity: 0.55 },
  { x: 132, w: 3, h: 62, opacity: 1 },
  { x: 166, w: 2, h: 44, opacity: 0.55 },
  { x: 196, w: 3, h: 76, opacity: 1 },
  { x: 232, w: 2, h: 38, opacity: 0.55 },
  { x: 258, w: 3, h: 54, opacity: 1 },
  { x: 292, w: 2, h: 24, opacity: 0.55 },
  { x: 318, w: 3, h: 40, opacity: 0.55 },
];

function IllustrativeBand() {
  return (
    <figure aria-label="Illustrative signal pattern, not activity data" className="mt-6">
      <div className="relative h-16 overflow-hidden border-y border-rule">
        <div
          aria-hidden
          className="absolute inset-0 opacity-40"
          style={{
            background:
              "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)",
          }}
        />
        <svg
          aria-hidden
          viewBox="0 0 336 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full text-foreground"
        >
          {ILLUSTRATION_BARS.map((bar) => (
            <rect
              key={bar.x}
              x={bar.x}
              y={100 - bar.h}
              width={bar.w}
              height={bar.h}
              fill="currentColor"
              opacity={bar.opacity}
            />
          ))}
        </svg>
      </div>
      <figcaption className="signal-label mt-2 flex justify-between text-[10px]">
        <span>Illustration</span>
        <span>Not activity data</span>
      </figcaption>
    </figure>
  );
}

export function AuthFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="@container/main min-h-dvh bg-background">
      <div className="flex min-h-dvh w-full flex-col px-3 py-5 @3xl/main:px-6 @3xl/main:py-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-foreground no-underline"
          >
            <Mark size={18} />
            <span className="text-[17px] leading-none font-semibold tracking-[-0.03em]">
              Pulsr
            </span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mt-8 flex flex-1 flex-col @3xl/main:grid @3xl/main:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.9fr)] @3xl/main:items-center @3xl/main:gap-12">
          <div className="min-w-0">
            <IllustrativeBand />
            <h1 className="mt-8 max-w-[16ch] text-[36px] leading-[0.95] font-semibold tracking-[-0.04em] @md/main:text-[44px] @5xl/main:text-[64px]">
              {title}
            </h1>
            <p className="mt-3 max-w-[48ch] text-[14px] leading-6 text-muted-foreground">
              {description}
            </p>
          </div>

          <div className="mt-8 min-w-0 @3xl/main:mt-0">
            <div className="w-full max-w-[400px] @3xl/main:ml-auto">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}

export function AuthWidgetFallback() {
  return (
    <div
      role="status"
      aria-label="Loading authentication form"
      className="animate-pulse border border-rule p-6"
    >
      <div className="h-4 w-32 bg-muted" />
      <div className="mt-6 h-9 w-full bg-muted" />
      <div className="mt-4 h-9 w-full bg-muted" />
      <div className="mt-6 h-9 w-full bg-muted" />
    </div>
  );
}
