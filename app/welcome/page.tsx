import { Suspense } from "react";
import Link from "next/link";
import { RequireAuth } from "@/components/auth-gate";
import { Mark } from "@/components/datamatics";
import { ProfileEditor } from "@/components/profile/profile-editor";
import { ThemeToggle } from "@/components/theme-toggle";

export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background text-foreground">
          <span className="signal-label">Loading Pulsr</span>
        </div>
      }
    >
      <RequireAuth>
        <main className="@container/main min-h-dvh bg-background">
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-rule px-3 py-4 @3xl/main:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-foreground no-underline"
          >
            <Mark size={18} />
            <span className="text-[17px] leading-none font-semibold tracking-[-0.03em]">
              Pulsr
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="signal-label hidden @md/main:inline">
              First run
            </span>
            <ThemeToggle />
          </div>
        </header>

        <div className="flex-1 @3xl/main:grid @3xl/main:grid-cols-[minmax(320px,0.9fr)_minmax(0,2fr)]">
          <div className="border-b border-rule px-3 py-8 @3xl/main:border-r @3xl/main:border-b-0 @3xl/main:px-6 @3xl/main:py-10">
            <div className="@3xl/main:sticky @3xl/main:top-10">
              <p className="signal-label">Welcome</p>
              <h1 className="mt-4 max-w-[14ch] text-[36px] leading-[0.95] font-semibold tracking-[-0.04em] @md/main:text-[56px] @5xl/main:text-[68px]">
                Your numbers, not someone else&apos;s.
              </h1>
              <p className="mt-4 max-w-[48ch] text-[14px] leading-6 text-muted-foreground">
                Pulsr calculates your calorie targets and heart-rate zones from
                the stats you type in. Nothing is estimated from a template.
              </p>
              <p className="mt-8 max-w-[48ch] border-t border-rule pt-4 text-[13px] leading-5 text-muted-foreground">
                Your entries stay private to your sign-in. No field is
                pre-filled from a default body.
              </p>
            </div>
          </div>

          <div className="min-w-0 px-3 pb-16 @3xl/main:px-6">
            <ProfileEditor redirectOnSave />
          </div>
        </div>
      </div>
    </main>
      </RequireAuth>
    </Suspense>
  );
}
