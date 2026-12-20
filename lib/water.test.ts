import { describe, expect, it } from "vitest";
import {
  entryIndexForGlass,
  filledGlasses,
  formatClockTime,
  goalReached,
  localDateFromTimestamp,
  totalMlOf,
  type WaterEntry,
} from "./water";

describe("localDateFromTimestamp", () => {
  it("keeps a late-evening entry on its own local day", () => {
    // 2026-12-21 20:00 UTC is 2026-12-22 01:30 in Asia/Kolkata (UTC+5:30).
    expect(localDateFromTimestamp(Date.UTC(2026, 11, 21, 20, 0, 0), "Asia/Kolkata")).toBe(
      "2026-12-22",
    );
  });

  it("uses UTC days when the timezone is UTC", () => {
    expect(localDateFromTimestamp(Date.UTC(2026, 11, 21, 20, 0, 0), "UTC")).toBe(
      "2026-12-21",
    );
  });

  it("maps midday timestamps to the same day", () => {
    expect(localDateFromTimestamp(Date.UTC(2026, 11, 20, 6, 0, 0), "Asia/Kolkata")).toBe(
      "2026-12-20",
    );
  });
});

describe("formatClockTime", () => {
  it("formats an epoch in the given timezone", () => {
    expect(formatClockTime(Date.UTC(2026, 11, 21, 20, 0, 0), "Asia/Kolkata")).toBe(
      "01:30",
    );
    expect(formatClockTime(Date.UTC(2026, 11, 21, 20, 0, 0), "UTC")).toBe("20:00");
  });
});

describe("totalMlOf", () => {
  it("sums the ml of the entries", () => {
    const entries: WaterEntry[] = [
      { at: 1, ml: 250 },
      { at: 2, ml: 250 },
      { at: 3, ml: 500 },
    ];
    expect(totalMlOf(entries)).toBe(1000);
  });

  it("returns 0 for no entries", () => {
    expect(totalMlOf([])).toBe(0);
  });
});

describe("filledGlasses", () => {
  const entries: WaterEntry[] = [
    { at: 1, ml: 250 },
    { at: 2, ml: 250 },
    { at: 3, ml: 250 },
  ];

  it("counts whole glasses up to the daily limit", () => {
    expect(filledGlasses(entries, 250, 10)).toBe(3);
  });

  it("caps at the water max", () => {
    const many: WaterEntry[] = Array.from({ length: 12 }, (_, i) => ({ at: i, ml: 250 }));
    expect(filledGlasses(many, 250, 10)).toBe(10);
  });

  it("rounds down partial glasses", () => {
    const partial: WaterEntry[] = [{ at: 1, ml: 400 }];
    expect(filledGlasses(partial, 250, 10)).toBe(1);
  });
});

describe("goalReached", () => {
  it("is met at exactly the goal (8 glasses of 250 ml)", () => {
    expect(goalReached(8 * 250, 8, 250)).toBe(true);
  });

  it("is not met before the goal", () => {
    expect(goalReached(7 * 250, 8, 250)).toBe(false);
  });

  it("is not met for empty settings", () => {
    expect(goalReached(0, 8, 0)).toBe(false);
  });
});

describe("entryIndexForGlass", () => {
  const entries: WaterEntry[] = [
    { at: 1, ml: 250 },
    { at: 2, ml: 250 },
    { at: 3, ml: 500 },
  ];

  it("finds the entry that owns glass n", () => {
    expect(entryIndexForGlass(entries, 250, 1)).toBe(0);
    expect(entryIndexForGlass(entries, 250, 2)).toBe(1);
    expect(entryIndexForGlass(entries, 250, 3)).toBe(2);
  });

  it("returns the entry that owns glass 4 and -1 for glass 5", () => {
    expect(entryIndexForGlass(entries, 250, 3)).toBe(2);
    expect(entryIndexForGlass(entries, 250, 4)).toBe(2);
    expect(entryIndexForGlass(entries, 250, 5)).toBe(-1);
  });

  it("returns 0 when the first entry covers several glasses", () => {
    const single: WaterEntry[] = [{ at: 1, ml: 500 }];
    expect(entryIndexForGlass(single, 250, 1)).toBe(0);
    expect(entryIndexForGlass(single, 250, 2)).toBe(0);
    expect(entryIndexForGlass(single, 250, 3)).toBe(-1);
  });
});
