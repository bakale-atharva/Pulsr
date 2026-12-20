import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

export async function RequireAuth({ children }: { children: ReactNode }) {
  if (clerkConfigured) {
    const { userId } = await auth();
    if (!userId) {
      redirect("/sign-in");
    }
  }
  return <>{children}</>;
}

export async function RedirectSignedIn({ children }: { children: ReactNode }) {
  if (clerkConfigured) {
    const { userId } = await auth();
    if (userId) {
      redirect("/");
    }
  }
  return <>{children}</>;
}
