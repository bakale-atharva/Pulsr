import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/nextjs";

type ClerkAppearance = NonNullable<ComponentProps<typeof ClerkProvider>["appearance"]>;

/**
 * Maps Clerk's widget onto the Datamatics tokens.
 * The values are CSS variables so light and dark switch with next-themes.
 */
export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--foreground)",
    colorPrimaryForeground: "var(--background)",
    colorBackground: "var(--background)",
    colorForeground: "var(--foreground)",
    colorMuted: "var(--muted)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--popover)",
    colorInputForeground: "var(--foreground)",
    colorBorder: "var(--rule)",
    colorNeutral: "var(--foreground)",
    colorDanger: "var(--destructive)",
    colorSuccess: "var(--state-completed)",
    colorWarning: "var(--state-unstarted)",
    colorShadow: "transparent",
    colorModalBackdrop: "rgba(0, 0, 0, 0.6)",
    borderRadius: "2px",
    fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
    fontFamilyButtons: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
    fontFamilyMono: "var(--font-geist-mono), ui-monospace, monospace",
    fontSize: "14px",
    spacing: "1rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full border border-rule bg-background shadow-none rounded-none",
    card: "bg-background shadow-none border-0 rounded-none",
    headerTitle: "font-sans text-foreground",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButton:
      "border border-rule bg-background text-foreground shadow-none rounded-[2px] hover:border-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    dividerLine: "bg-rule",
    dividerText: "text-muted-foreground data",
    formFieldLabel: "signal-label",
    formFieldInput:
      "border border-input bg-popover text-foreground shadow-none rounded-[2px] focus:border-ring focus:ring-0",
    formButtonPrimary:
      "bg-primary text-primary-foreground shadow-none rounded-[2px] text-[14px] font-medium normal-case hover:bg-primary/85",
    formFieldErrorText: "text-destructive",
    alertText: "text-destructive",
    footerActionText: "text-muted-foreground",
    footerActionLink: "text-foreground underline underline-offset-4",
    avatarBox: "size-8 ring-1 ring-rule grayscale",
    userButtonPopoverCard: "border border-rule bg-popover shadow-none rounded-[2px]",
    userButtonPopoverActionButton: "hover:bg-muted",
    userButtonPopoverActionButtonText: "text-foreground",
    userButtonPopoverFooter: "hidden",
  },
} satisfies ClerkAppearance;
