import { describe, expect, it } from "vitest";
import {
  evaluateGlobalKeyDown,
  filterCommands,
  isEditableTarget,
  resolveChordRoute,
  type CommandItem,
} from "./shortcuts";

describe("resolveChordRoute", () => {
  it("maps G-prefixed destination keys", () => {
    expect(resolveChordRoute("T")).toBe("/");
    expect(resolveChordRoute("s")).toBe("/sleep");
    expect(resolveChordRoute("c")).toBe("/calories");
    expect(resolveChordRoute("w")).toBe("/water");
    expect(resolveChordRoute("r")).toBe("/training");
    expect(resolveChordRoute("x")).toBeNull();
  });
});

describe("isEditableTarget", () => {
  it("detects inputs, textareas, selects, and contenteditable elements", () => {
    expect(isEditableTarget({ tagName: "INPUT" })).toBe(true);
    expect(isEditableTarget({ tagName: "textarea" })).toBe(true);
    expect(isEditableTarget({ tagName: "SELECT" })).toBe(true);
    expect(isEditableTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("evaluateGlobalKeyDown", () => {
  const base = {
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    inInput: false,
    modalOpen: false,
    gPending: false,
  };

  it("opens command palette on Cmd+K / Ctrl+K even inside inputs or modals", () => {
    expect(
      evaluateGlobalKeyDown({ ...base, key: "k", metaKey: true, inInput: true }),
    ).toEqual({ type: "open-palette" });
    expect(
      evaluateGlobalKeyDown({ ...base, key: "K", ctrlKey: true, modalOpen: true }),
    ).toEqual({ type: "open-palette" });
  });

  it("opens shortcuts sheet on ? outside inputs", () => {
    expect(
      evaluateGlobalKeyDown({ ...base, key: "?", shiftKey: true }),
    ).toEqual({ type: "open-shortcuts" });
    expect(
      evaluateGlobalKeyDown({ ...base, key: "?", shiftKey: true, inInput: true }),
    ).toEqual({ type: "none" });
  });

  it("adds water on standalone W, and navigates to /water on G then W", () => {
    expect(evaluateGlobalKeyDown({ ...base, key: "w" })).toEqual({
      type: "add-water",
    });
    expect(evaluateGlobalKeyDown({ ...base, key: "g" })).toEqual({
      type: "start-chord",
    });
    expect(
      evaluateGlobalKeyDown({ ...base, key: "w", gPending: true }),
    ).toEqual({ type: "navigate", href: "/water" });
  });

  it("never hijacks browser shortcuts like Cmd+W or Cmd+R", () => {
    expect(
      evaluateGlobalKeyDown({ ...base, key: "w", metaKey: true }),
    ).toEqual({ type: "none" });
    expect(
      evaluateGlobalKeyDown({ ...base, key: "r", ctrlKey: true, gPending: true }),
    ).toEqual({ type: "none" });
  });

  it("clears chord on unknown second key", () => {
    expect(
      evaluateGlobalKeyDown({ ...base, key: "z", gPending: true }),
    ).toEqual({ type: "clear-chord" });
  });
});

describe("filterCommands", () => {
  const items: CommandItem[] = [
    { id: "today", label: "Go to Today", group: "Navigation", shortcut: ["G", "T"] },
    { id: "water-add", label: "Add water (+1 glass)", group: "Actions", shortcut: ["W"], keywords: "hydrate" },
  ];

  it("filters by label, group, keywords, or shortcut", () => {
    expect(filterCommands(items, "hydrate").map((i) => i.id)).toEqual(["water-add"]);
    expect(filterCommands(items, "G T").map((i) => i.id)).toEqual(["today"]);
    expect(filterCommands(items, "nonexistent")).toEqual([]);
  });
});
