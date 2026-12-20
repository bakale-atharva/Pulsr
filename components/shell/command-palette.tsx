"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQuery } from "convex/react";
import { useTheme } from "next-themes";
import {
  Activity,
  BookOpen,
  Command,
  Droplet,
  Dumbbell,
  Flame,
  Keyboard,
  Moon,
  Plus,
  Search,
  Settings,
  SunMoon,
  X,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { todayIn } from "@/lib/dates";
import {
  evaluateGlobalKeyDown,
  filterCommands,
  isEditableTarget,
  SHORTCUT_HINTS,
  type CommandItem,
} from "@/lib/shortcuts";

function nowMs(): number {
  return Date.now();
}

type ActionableCommand = CommandItem & {
  icon: ReactNode;
  run: () => void;
};

type WaterToast = {
  kind: "success" | "error";
  message: string;
  date?: string;
};

function ShortcutKeys({ keys }: { keys: string[] }) {
  return (
    <span className="ml-auto inline-flex items-center gap-1 pointer-coarse:hidden">
      {keys.map((key, index) => (
        <kbd
          key={`${key}-${index}`}
          className="data text-[11px] opacity-60"
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}

export function CommandSystem({
  paletteOpen,
  onPaletteOpenChange,
  shortcutsOpen,
  onShortcutsOpenChange,
  onChordChange,
}: {
  paletteOpen: boolean;
  onPaletteOpenChange: (open: boolean) => void;
  shortcutsOpen: boolean;
  onShortcutsOpenChange: (open: boolean) => void;
  onChordChange: (active: boolean) => void;
}) {
  const router = useRouter();
  const profile = useQuery(api.profiles.get);
  const addWater = useMutation(api.water.add);
  const undoWater = useMutation(api.water.undoLast);
  const { resolvedTheme, setTheme } = useTheme();

  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [toast, setToast] = useState<WaterToast | null>(null);
  const chordTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const gPendingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((next: WaterToast) => {
    setToast(next);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const clearChord = useCallback(() => {
    if (chordTimerRef.current !== null) {
      window.clearTimeout(chordTimerRef.current);
      chordTimerRef.current = null;
    }
    if (gPendingRef.current) {
      gPendingRef.current = false;
      onChordChange(false);
    }
  }, [onChordChange]);

  const startChord = useCallback(() => {
    if (chordTimerRef.current !== null) {
      window.clearTimeout(chordTimerRef.current);
    }
    gPendingRef.current = true;
    onChordChange(true);
    chordTimerRef.current = window.setTimeout(() => {
      gPendingRef.current = false;
      chordTimerRef.current = null;
      onChordChange(false);
    }, 1000);
  }, [onChordChange]);

  const handleQuickAddWater = useCallback(async () => {
    if (!profile) {
      router.push("/welcome");
      return;
    }
    const today = todayIn(profile.timeZone);
    try {
      await addWater({ at: nowMs(), ml: profile.glassMl });
      showToast({
        kind: "success",
        message: `Added +${profile.glassMl} ml water`,
        date: today,
      });
    } catch (err) {
      showToast({
        kind: "error",
        message: err instanceof Error ? err.message : "Could not log water",
      });
    }
  }, [addWater, profile, router, showToast]);

  const handleUndoToastWater = useCallback(
    async (date: string) => {
      try {
        const removed = await undoWater({ date });
        showToast({
          kind: "success",
          message: removed ? `Removed ${removed.ml} ml` : "Nothing to undo",
        });
      } catch (err) {
        showToast({
          kind: "error",
          message: err instanceof Error ? err.message : "Could not undo",
        });
      }
    },
    [showToast, undoWater],
  );

  const commands = useMemo<ActionableCommand[]>(() => {
    const today = profile ? todayIn(profile.timeZone) : null;
    const go = (href: string) => () => {
      onPaletteOpenChange(false);
      router.push(href);
    };

    const items: ActionableCommand[] = [
      {
        id: "add-water",
        label: profile
          ? `Add water (+${profile.glassMl} ml)`
          : "Add water (+1 glass)",
        group: "Actions",
        shortcut: ["W"],
        keywords: "hydrate drink glass",
        icon: <Plus className="size-4 shrink-0" aria-hidden />,
        run: () => {
          onPaletteOpenChange(false);
          void handleQuickAddWater();
        },
      },
      ...(today
        ? [
            {
              id: "today-session",
              label: "Open today's workout session",
              group: "Actions" as const,
              keywords: "lift cardio log sets",
              icon: <Dumbbell className="size-4 shrink-0" aria-hidden />,
              run: go(`/training/${today}`),
            },
          ]
        : []),
      {
        id: "nav-today",
        label: "Go to Today",
        group: "Navigation",
        shortcut: ["G", "T"],
        keywords: "home overview signal quick log",
        icon: <Activity className="size-4 shrink-0" aria-hidden />,
        run: go("/"),
      },
      {
        id: "nav-sleep",
        label: "Go to Sleep",
        group: "Navigation",
        shortcut: ["G", "S"],
        keywords: "hypnogram stages bedtime",
        icon: <Moon className="size-4 shrink-0" aria-hidden />,
        run: go("/sleep"),
      },
      {
        id: "nav-calories",
        label: "Go to Calories",
        group: "Navigation",
        shortcut: ["G", "C"],
        keywords: "meals food nutrition macros",
        icon: <Flame className="size-4 shrink-0" aria-hidden />,
        run: go("/calories"),
      },
      {
        id: "nav-recipes",
        label: "Go to Recipes",
        group: "Navigation",
        keywords: "ingredients usda",
        icon: <BookOpen className="size-4 shrink-0" aria-hidden />,
        run: go("/calories/recipes"),
      },
      {
        id: "nav-water",
        label: "Go to Water",
        group: "Navigation",
        shortcut: ["G", "W"],
        keywords: "hydration glasses heatmap",
        icon: <Droplet className="size-4 shrink-0" aria-hidden />,
        run: go("/water"),
      },
      {
        id: "nav-training",
        label: "Go to Training",
        group: "Navigation",
        shortcut: ["G", "R"],
        keywords: "workout steps heart rate weight",
        icon: <Dumbbell className="size-4 shrink-0" aria-hidden />,
        run: go("/training"),
      },
      {
        id: "nav-settings",
        label: "Go to Settings",
        group: "Navigation",
        keywords: "profile export json delete",
        icon: <Settings className="size-4 shrink-0" aria-hidden />,
        run: go("/settings"),
      },
      {
        id: "toggle-theme",
        label: `Switch to ${resolvedTheme === "light" ? "dark" : "light"} theme`,
        group: "Preferences",
        keywords: "appearance mode dark light",
        icon: <SunMoon className="size-4 shrink-0" aria-hidden />,
        run: () => {
          onPaletteOpenChange(false);
          setTheme(resolvedTheme === "light" ? "dark" : "light");
        },
      },
      {
        id: "show-shortcuts",
        label: "Keyboard shortcuts",
        group: "Preferences",
        shortcut: ["?"],
        keywords: "help keys",
        icon: <Keyboard className="size-4 shrink-0" aria-hidden />,
        run: () => {
          onPaletteOpenChange(false);
          onShortcutsOpenChange(true);
        },
      },
    ];

    return items;
  }, [
    handleQuickAddWater,
    onPaletteOpenChange,
    onShortcutsOpenChange,
    profile,
    resolvedTheme,
    router,
    setTheme,
  ]);

  const filtered = useMemo(
    () => filterCommands(commands, query),
    [commands, query],
  );
  const safeHighlight =
    filtered.length === 0 ? -1 : Math.min(highlightedIndex, filtered.length - 1);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const inInput = isEditableTarget(
        event.target as {
          tagName?: string;
          isContentEditable?: boolean;
          role?: string | null;
        } | null,
      );
      const decision = evaluateGlobalKeyDown({
        key: event.key,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        inInput,
        modalOpen: paletteOpen || shortcutsOpen,
        gPending: gPendingRef.current,
      });

      switch (decision.type) {
        case "open-palette":
          event.preventDefault();
          clearChord();
          onShortcutsOpenChange(false);
          setQuery("");
          setHighlightedIndex(0);
          onPaletteOpenChange(!paletteOpen);
          break;
        case "open-shortcuts":
          event.preventDefault();
          clearChord();
          onPaletteOpenChange(false);
          onShortcutsOpenChange(true);
          break;
        case "start-chord":
          event.preventDefault();
          startChord();
          break;
        case "navigate":
          event.preventDefault();
          clearChord();
          router.push(decision.href);
          break;
        case "add-water":
          event.preventDefault();
          clearChord();
          void handleQuickAddWater();
          break;
        case "clear-chord":
          clearChord();
          break;
        case "none":
          if (event.key === "Escape") {
            clearChord();
          }
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    clearChord,
    handleQuickAddWater,
    onPaletteOpenChange,
    onShortcutsOpenChange,
    paletteOpen,
    router,
    shortcutsOpen,
    startChord,
  ]);

  useEffect(() => {
    return () => {
      if (chordTimerRef.current !== null) {
        window.clearTimeout(chordTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const grouped = useMemo(() => {
    const groups: Array<{
      name: CommandItem["group"];
      items: Array<{ item: ActionableCommand; index: number }>;
    }> = [];
    const order: CommandItem["group"][] = ["Actions", "Navigation", "Preferences"];
    for (const groupName of order) {
      const items = filtered
        .map((item, index) => ({ item, index }))
        .filter((entry) => entry.item.group === groupName);
      if (items.length > 0) {
        groups.push({ name: groupName, items });
      }
    }
    return groups;
  }, [filtered]);

  return (
    <>
      <Dialog.Root
        open={paletteOpen}
        onOpenChange={(open) => {
          if (open) {
            setQuery("");
            setHighlightedIndex(0);
          }
          onPaletteOpenChange(open);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60" />
          <Dialog.Popup
            initialFocus={inputRef}
            className="fixed top-[14vh] left-1/2 z-50 w-[calc(100vw-24px)] max-w-[640px] -translate-x-1/2 border border-rule bg-popover text-popover-foreground outline-none"
          >
            <Dialog.Title className="sr-only">Command palette</Dialog.Title>
            <Dialog.Description className="sr-only">
              Search navigation and quick actions.
            </Dialog.Description>

            <div className="flex items-center gap-3 border-b border-rule px-4">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-palette-list"
                aria-activedescendant={
                  safeHighlight >= 0
                    ? `cmd-item-${filtered[safeHighlight]?.id}`
                    : undefined
                }
                aria-label="Search commands"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (filtered.length > 0) {
                      setHighlightedIndex((prev) => (prev + 1) % filtered.length);
                    }
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (filtered.length > 0) {
                      setHighlightedIndex(
                        (prev) => (prev - 1 + filtered.length) % filtered.length,
                      );
                    }
                  } else if (e.key === "Enter") {
                    const target = filtered[safeHighlight];
                    if (target) {
                      e.preventDefault();
                      target.run();
                    }
                  }
                }}
                placeholder="Type a command or screen…"
                className="h-12 w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <Dialog.Close
                aria-label="Close command palette"
                className="flex size-7 shrink-0 items-center justify-center rounded-[2px] border border-rule text-muted-foreground hover:border-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden />
              </Dialog.Close>
            </div>

            <div
              id="command-palette-list"
              role="listbox"
              aria-label="Commands"
              className="max-h-[min(60vh,420px)] overflow-y-auto py-2"
            >
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-[13.5px] text-muted-foreground">
                  No matches for &ldquo;{query.trim()}&rdquo;
                </p>
              ) : (
                grouped.map((group) => (
                  <div key={group.name} className="py-1">
                    <div className="signal-label px-4 py-2">{group.name}</div>
                    {group.items.map(({ item, index }) => {
                      const active = index === safeHighlight;
                      return (
                        <button
                          key={item.id}
                          id={`cmd-item-${item.id}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseEnter={() => setHighlightedIndex(index)}
                          onClick={() => item.run()}
                          className={`flex h-9 w-full items-center gap-3 px-4 text-left text-[13.5px] transition-colors ${
                            active
                              ? "inverted"
                              : "text-foreground hover:bg-tile"
                          }`}
                        >
                          <span
                            className={
                              active ? "text-background" : "text-muted-foreground"
                            }
                          >
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                          {item.shortcut && <ShortcutKeys keys={item.shortcut} />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-2 text-[11px] text-muted-foreground">
              <span className="data">↑↓ MOVE · ↵ RUN · ESC CLOSE</span>
              <span className="data pointer-coarse:hidden">? SHORTCUTS</span>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={shortcutsOpen} onOpenChange={onShortcutsOpenChange}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60" />
          <Dialog.Popup className="fixed top-[14vh] left-1/2 z-50 w-[calc(100vw-24px)] max-w-[520px] -translate-x-1/2 border border-rule bg-popover text-popover-foreground outline-none">
            <div className="flex items-center justify-between border-b border-rule px-5 py-4">
              <div>
                <Dialog.Title className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
                  Keyboard shortcuts
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-[13px] text-muted-foreground">
                  Available across Pulsr outside text inputs.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close shortcuts"
                className="flex size-7 items-center justify-center rounded-[2px] border border-rule text-muted-foreground hover:border-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden />
              </Dialog.Close>
            </div>

            <div className="divide-y divide-border">
              {SHORTCUT_HINTS.map((row) => (
                <div
                  key={row.action}
                  className="flex h-10 items-center justify-between gap-4 px-5"
                >
                  <span className="text-[14px]">{row.action}</span>
                  <span className="inline-flex items-center gap-1.5">
                    {row.keys.map((k, idx) => (
                      <kbd
                        key={`${row.action}-${k}-${idx}`}
                        className="data inline-flex h-6 min-w-6 items-center justify-center border border-rule px-1.5 text-[11px]"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end border-t border-rule px-5 py-3">
              <Dialog.Close className="inline-flex h-8 items-center rounded-[2px] border border-rule px-3 text-[13px] font-medium hover:border-foreground">
                Close
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {toast && (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`fixed right-4 bottom-4 z-50 flex items-center gap-3 border border-rule bg-popover px-3.5 py-2.5 text-[13px] text-popover-foreground ${
            toast.kind === "error" ? "border-l-2 border-l-destructive" : ""
          }`}
        >
          <span className="data">{toast.message}</span>
          {toast.kind === "success" && toast.date && (
            <button
              type="button"
              onClick={() => void handleUndoToastWater(toast.date!)}
              className="data text-[11px] uppercase underline underline-offset-4 hover:opacity-80"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}

export function CommandsTrigger({
  onClick,
  chordActive,
}: {
  onClick: () => void;
  chordActive: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {chordActive && (
        <span
          role="status"
          aria-live="polite"
          className="inverted data inline-flex h-8 items-center px-2.5 text-[11px] uppercase"
        >
          G …
        </span>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label="Open command palette"
        className="flex h-8 items-center gap-2 rounded-[2px] border border-rule bg-transparent px-3 text-[13px] text-foreground transition-colors hover:border-foreground"
      >
        <Command className="size-3.5 text-muted-foreground" aria-hidden />
        <span className="hidden @xl/top:inline">Commands</span>
        <kbd className="data text-[11px] opacity-60 pointer-coarse:hidden">
          ⌘K
        </kbd>
      </button>
    </div>
  );
}
