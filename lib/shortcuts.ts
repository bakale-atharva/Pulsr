export const CHORD_ROUTES = {
  t: "/",
  s: "/sleep",
  c: "/calories",
  w: "/water",
  r: "/training",
} as const;

export type ChordKey = keyof typeof CHORD_ROUTES;

export type ShortcutHintRow = {
  action: string;
  keys: string[];
  category: "Navigation" | "Actions" | "General";
};

export const SHORTCUT_HINTS: ReadonlyArray<ShortcutHintRow> = [
  { action: "Open command palette", keys: ["⌘K"], category: "General" },
  { action: "Keyboard shortcuts", keys: ["?"], category: "General" },
  { action: "Add 1 glass of water", keys: ["W"], category: "Actions" },
  { action: "Go to Today", keys: ["G", "T"], category: "Navigation" },
  { action: "Go to Sleep", keys: ["G", "S"], category: "Navigation" },
  { action: "Go to Calories", keys: ["G", "C"], category: "Navigation" },
  { action: "Go to Water", keys: ["G", "W"], category: "Navigation" },
  { action: "Go to Training", keys: ["G", "R"], category: "Navigation" },
];

export type CommandItem = {
  id: string;
  label: string;
  group: "Navigation" | "Actions" | "Preferences";
  shortcut?: string[];
  keywords?: string;
};

export function resolveChordRoute(key: string): string | null {
  const normalized = key.trim().toLowerCase();
  if (normalized in CHORD_ROUTES) {
    return CHORD_ROUTES[normalized as ChordKey];
  }
  return null;
}

export function isEditableTarget(target: {
  tagName?: string;
  isContentEditable?: boolean;
  role?: string | null;
} | null): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (target.role === "textbox" || target.role === "combobox") {
    return true;
  }
  return false;
}

export function filterCommands<T extends CommandItem>(
  items: ReadonlyArray<T>,
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...items];
  return items.filter((item) => {
    const haystack = `${item.label} ${item.group} ${item.keywords ?? ""} ${(item.shortcut ?? []).join(" ")}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export type KeyDecision =
  | { type: "none" }
  | { type: "open-palette" }
  | { type: "open-shortcuts" }
  | { type: "start-chord" }
  | { type: "navigate"; href: string }
  | { type: "add-water" }
  | { type: "clear-chord" };

export function evaluateGlobalKeyDown(args: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  inInput: boolean;
  modalOpen: boolean;
  gPending: boolean;
}): KeyDecision {
  const lower = args.key.toLowerCase();

  if ((args.metaKey || args.ctrlKey) && !args.altKey && lower === "k") {
    return { type: "open-palette" };
  }

  if (args.modalOpen || args.inInput) {
    return { type: "none" };
  }

  if (args.metaKey || args.ctrlKey || args.altKey) {
    return { type: "none" };
  }

  if (args.key === "?" || (lower === "/" && args.shiftKey)) {
    return { type: "open-shortcuts" };
  }

  if (args.gPending) {
    const href = resolveChordRoute(lower);
    if (href) {
      return { type: "navigate", href };
    }
    return { type: "clear-chord" };
  }

  if (lower === "g" && !args.shiftKey) {
    return { type: "start-chord" };
  }

  if (lower === "w" && !args.shiftKey) {
    return { type: "add-water" };
  }

  return { type: "none" };
}
