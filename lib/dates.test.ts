import { describe, expect, it } from "vitest";
import {
  addDays,
  diffDays,
  eachDate,
  formatShortDate,
  isLocalDate,
  localDateFromDate,
  parseLocalDate,
  todayIn,
  weekdayShort,
} from "./dates";

describe("dates", () => {
  it("validates real YYYY-MM-DD calendar dates", () => {
    expect(isLocalDate("2026-12-20")).toBe(true);
    expect(isLocalDate("2028-02-29")).toBe(true);
    expect(isLocalDate("2026-02-29")).toBe(false);
    expect(isLocalDate("2026-2-3")).toBe(false);
    expect(isLocalDate("2026-13-01")).toBe(false);
    expect(isLocalDate("2026-04-31")).toBe(false);
    expect(isLocalDate("not-a-date")).toBe(false);
  });

  it("parses dates into calendar parts", () => {
    expect(parseLocalDate("2026-01-13")).toEqual({ year: 2026, month: 1, day: 13 });
    expect(() => parseLocalDate("2026-02-30")).toThrow(RangeError);
  });

  it("adds days across month ends and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-12-20", 0)).toBe("2026-12-20");
  });

  it("counts calendar days between dates", () => {
    expect(diffDays("2026-12-20", "2026-12-20")).toBe(0);
    expect(diffDays("2026-12-20", "2026-12-31")).toBe(11);
    expect(diffDays("2026-12-20", "2027-01-01")).toBe(12);
    expect(diffDays("2028-02-28", "2028-03-01")).toBe(2);
    expect(diffDays("2027-01-01", "2026-12-31")).toBe(-1);
  });

  it("builds inclusive date ranges", () => {
    expect(eachDate("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(eachDate("2026-12-20", "2026-12-20")).toEqual(["2026-12-20"]);
    expect(eachDate("2026-12-21", "2026-12-20")).toEqual([]);
  });

  it("gets the local date in a given timezone", () => {
    const instant = new Date("2026-12-20T23:30:00Z");
    expect(localDateFromDate(instant, "UTC")).toBe("2026-12-20");
    expect(localDateFromDate(instant, "America/Los_Angeles")).toBe("2026-12-20");
    expect(localDateFromDate(instant, "Asia/Kolkata")).toBe("2026-12-21");
    expect(localDateFromDate(instant, "Pacific/Kiritimati")).toBe("2026-12-21");
  });

  it("uses the browser local date when no timezone is given", () => {
    const local = new Date(2026, 11, 20, 23, 59, 0);
    expect(localDateFromDate(local)).toBe("2026-12-20");
    const early = new Date(2026, 0, 1, 0, 1, 0);
    expect(localDateFromDate(early)).toBe("2026-01-01");
  });

  it("computes today in a timezone from a supplied instant", () => {
    const now = new Date("2026-12-20T20:00:00Z");
    expect(todayIn("Asia/Kolkata", now)).toBe("2026-12-21");
    expect(todayIn("America/New_York", now)).toBe("2026-12-20");
  });

  it("formats short uppercase dates and weekdays", () => {
    expect(formatShortDate("2026-05-16")).toBe("16 MAY");
    expect(formatShortDate("2026-01-13")).toBe("13 JAN");
    expect(weekdayShort("2026-12-20")).toBe("SUN");
    expect(weekdayShort("2026-12-21")).toBe("MON");
  });
});
