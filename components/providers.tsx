"use client";

import { useState, type ReactNode } from "react";
import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { clerkAppearance } from "@/lib/clerk-appearance";

function ThemeRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        {children}
      </ThemeProvider>
    </MotionConfig>
  );
}

function SetupNotice() {
  return (
    <ThemeRoot>
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 text-foreground">
        <div className="w-full max-w-xl border border-rule">
          <div
            aria-hidden
            className="h-8 border-b border-rule opacity-60"
            style={{
              background:
                "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)",
            }}
          />
          <div className="p-6">
            <p className="signal-label">Workspace setup</p>
            <h1 className="mt-3 text-[20px] leading-7 font-semibold tracking-[-0.02em]">
              Pulsr needs its Clerk and Convex keys
            </h1>
            <p className="mt-2 max-w-[60ch] text-[14px] leading-6 text-muted-foreground">
              Add the Clerk publishable key and Convex URL to your local
              environment, then restart the app.
            </p>
          </div>
        </div>
      </main>
    </ThemeRoot>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [convex] = useState(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    return url ? new ConvexReactClient(url) : null;
  });
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey || !convex) {
    return <SetupNotice />;
  }

  return (
    <ThemeRoot>
      <ClerkProvider
        publishableKey={publishableKey}
        appearance={clerkAppearance}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/sign-in"
      >
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          {children}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </ThemeRoot>
  );
}
