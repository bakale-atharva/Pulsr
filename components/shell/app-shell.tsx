"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { useUser, UserButton } from "@clerk/nextjs";
import {
  Activity,
  BookOpen,
  Droplet,
  Dumbbell,
  Flame,
  Menu,
  Moon,
  Search,
  Settings,
  X,
} from "lucide-react";
import { Mark } from "@/components/datamatics";
import {
  CommandSystem,
  CommandsTrigger,
} from "@/components/shell/command-palette";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Activity, shortcut: "G T" },
  { href: "/sleep", label: "Sleep", icon: Moon, shortcut: "G S" },
  { href: "/calories", label: "Calories", icon: Flame, shortcut: "G C" },
  { href: "/calories/recipes", label: "Recipes", icon: BookOpen, shortcut: null },
  { href: "/water", label: "Water", icon: Droplet, shortcut: "G W" },
  { href: "/training", label: "Training", icon: Dumbbell, shortcut: "G R" },
] as const;

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/calories") return pathname === "/calories";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarProfile() {
  const { isLoaded, user } = useUser();

  if (!isLoaded || !user) {
    return (
      <div className="flex h-[52px] items-center gap-2.5 border-t border-rule px-3.5">
        <div
          aria-hidden
          className="size-8 shrink-0 animate-pulse rounded-full bg-muted"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="h-3 w-24 animate-pulse bg-muted" />
          <div className="h-2.5 w-32 animate-pulse bg-muted" />
        </div>
      </div>
    );
  }

  const name = user.fullName || user.primaryEmailAddress?.emailAddress || "Signed in";
  const email = user.primaryEmailAddress?.emailAddress ?? "";

  return (
    <div className="flex h-[52px] items-center gap-2.5 border-t border-rule px-3.5">
      <UserButton />
      <div className="min-w-0">
        <p className="truncate text-[13px] leading-4 font-medium">{name}</p>
        <p className="data truncate text-[11px] leading-4 text-muted-foreground">
          {email}
        </p>
      </div>
    </div>
  );
}

function SidebarContent({
  showClose = false,
  onNavigate,
  onOpenPalette,
}: {
  showClose?: boolean;
  onNavigate?: () => void;
  onOpenPalette: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar">
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-rule px-3.5">
        <Mark size={18} />
        <span className="text-[17px] leading-none font-semibold tracking-[-0.03em]">
          Pulsr
        </span>
        {showClose && (
          <Dialog.Close
            aria-label="Close navigation"
            className="ml-auto flex size-7 items-center justify-center rounded-[2px] border border-rule text-foreground hover:border-foreground"
          >
            <X aria-hidden className="size-4" />
          </Dialog.Close>
        )}
      </div>

      <div className="px-2 pt-3 pb-1">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            onOpenPalette();
          }}
          className="flex h-8 w-full items-center gap-2 rounded-[2px] border border-sidebar-border px-2.5 text-[13px] text-muted-foreground transition-colors hover:border-input hover:text-foreground"
        >
          <Search aria-hidden className="size-3.5 shrink-0" />
          <span>Search</span>
          <kbd className="data ml-auto text-[11px] opacity-60 pointer-coarse:hidden">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav
        aria-label="Main"
        className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 py-2"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 shrink-0 items-center gap-2.5 rounded-[2px] px-2 text-[13.5px] leading-none transition-colors ${
                active
                  ? "inverted"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon
                aria-hidden
                className={`size-4 shrink-0 ${active ? "" : "text-muted-foreground"}`}
              />
              <span className="truncate">{item.label}</span>
              {item.shortcut && (
                <kbd className="data ml-auto text-[11px] opacity-60 pointer-coarse:hidden">
                  {item.shortcut}
                </kbd>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto shrink-0">
        <div className="border-t border-rule px-2 py-2">
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={isActivePath(pathname, "/settings") ? "page" : undefined}
            className={`flex h-8 items-center gap-2.5 rounded-[2px] px-2 text-[13.5px] leading-none transition-colors ${
              isActivePath(pathname, "/settings")
                ? "inverted"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Settings
              aria-hidden
              className={`size-4 shrink-0 ${
                isActivePath(pathname, "/settings") ? "" : "text-muted-foreground"
              }`}
            />
            <span className="truncate">Settings</span>
          </Link>
        </div>
        <SidebarProfile />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [chordActive, setChordActive] = useState(false);

  return (
    <div className="flex h-dvh w-full overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[2px] focus:bg-foreground focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-background"
      >
        Skip to content
      </a>

      <aside className="hidden h-dvh w-60 shrink-0 flex-col border-r border-rule bg-sidebar md:flex">
        <SidebarContent onOpenPalette={() => setPaletteOpen(true)} />
      </aside>

      <div className="@container/main flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="@container/top flex h-12 shrink-0 items-center justify-between gap-3 border-b border-rule bg-background px-3 @3xl/main:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
              <Dialog.Trigger
                aria-label="Open navigation"
                className="flex size-8 shrink-0 items-center justify-center rounded-[2px] border border-rule text-foreground hover:border-foreground md:hidden"
              >
                <Menu aria-hidden className="size-4" />
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/60 md:hidden" />
                <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-60 max-w-[85vw] flex-col border-r border-rule bg-background outline-none md:hidden">
                  <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                  <Dialog.Description className="sr-only">
                    Move between Pulsr screens.
                  </Dialog.Description>
                  <SidebarContent
                    showClose
                    onNavigate={() => setSheetOpen(false)}
                    onOpenPalette={() => setPaletteOpen(true)}
                  />
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>

            <span className="signal-label hidden shrink-0 @md/top:inline">
              Workspace
            </span>
            <span
              aria-hidden
              className="data hidden text-[12px] text-faint @md/top:inline"
            >
              /
            </span>
            <span className="truncate text-[13.5px] leading-none font-medium">
              Personal
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <CommandsTrigger
              chordActive={chordActive}
              onClick={() => setPaletteOpen(true)}
            />
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <main id="main-content" className="min-w-0">
            {children}
          </main>
        </div>
      </div>

      <CommandSystem
        paletteOpen={paletteOpen}
        onPaletteOpenChange={setPaletteOpen}
        shortcutsOpen={shortcutsOpen}
        onShortcutsOpenChange={setShortcutsOpen}
        onChordChange={setChordActive}
      />
    </div>
  );
}
