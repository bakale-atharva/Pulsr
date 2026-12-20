import { describe, expect, it } from "vitest";
import { buildSignalBand } from "./signal-band";

describe("buildSignalBand", () => {
  it("builds 7 days × 48 slots with empty counts when no events exist", () => {
    const result = buildSignalBand({
      today: "2026-12-20",
      timeZone: "Asia/Kolkata",
      waterEntries: [],
      mealEntries: [],
      setLogs: [],
      cardioLogs: [],
    });

    expect(result.days).toHaveLength(7);
    expect(result.days.map((d) => d.label)).toEqual([
      "MON",
      "TUE",
      "WED",
      "THU",
      "FRI",
      "SAT",
      "SUN",
    ]);
    for (const day of result.days) {
      expect(day.input).toHaveLength(48);
      expect(day.output).toHaveLength(48);
      expect(day.input?.every((n) => n === 0)).toBe(true);
      expect(day.output?.every((n) => n === 0)).toBe(true);
    }
    expect(result.totalEvents).toBe(0);
    expect(result.label).toBe("No activity recorded in the last 7 days");
  });

  it("places water & meals into input slots and sets & cardio into output slots in local timezone", () => {
    // 2026-12-20 07:15 IST = 2026-12-20T01:45:00Z -> slot 14 (7*2 + 0)
    // 2026-12-20 23:45 IST = 2026-12-20T18:15:00Z -> slot 47 (23*2 + 1)
    // 2026-12-14 00:05 IST = 2026-12-13T18:35:00Z -> first day (MON), slot 0
    // 2026-12-13 23:55 IST = 2026-12-13T18:25:00Z -> outside 7-day window, ignored
    const waterAt = Date.parse("2026-12-20T01:45:00.000Z");
    const mealAt = Date.parse("2026-12-20T01:55:00.000Z");
    const setAt = Date.parse("2026-12-20T18:15:00.000Z");
    const cardioAt = Date.parse("2026-12-13T18:35:00.000Z");
    const outOfWindowAt = Date.parse("2026-12-13T18:25:00.000Z");

    const result = buildSignalBand({
      today: "2026-12-20",
      timeZone: "Asia/Kolkata",
      waterEntries: [{ at: waterAt }, { at: outOfWindowAt }],
      mealEntries: [{ at: mealAt }],
      setLogs: [{ at: setAt }],
      cardioLogs: [{ at: cardioAt }],
    });

    expect(result.inputCount).toBe(2);
    expect(result.outputCount).toBe(2);
    expect(result.totalEvents).toBe(4);
    expect(result.days[6].input?.[14]).toBe(2);
    expect(result.days[6].output?.[47]).toBe(1);
    expect(result.days[0].output?.[0]).toBe(1);
  });
});
