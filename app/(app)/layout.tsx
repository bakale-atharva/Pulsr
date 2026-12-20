import { Suspense, type ReactNode } from "react";
import { RequireAuth } from "@/components/auth-gate";
import { AppShell } from "@/components/shell/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background text-foreground">
          <span className="signal-label">Loading Pulsr</span>
        </div>
      }
    >
      <RequireAuth>
        <AppShell>{children}</AppShell>
      </RequireAuth>
    </Suspense>
  );
}
