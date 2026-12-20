import { describe, expect, it } from "vitest";
import { eachDate, weekdayShort } from "./dates";
import { historyStart, mondayOf, toWeeks, waterLevel } from "./water-history";

describe("waterLevel", () => {
  it("steps by share of the goal and tops out when the goal is met", () => {
    const goal = 2000;
    expect(
      [0, 250, 999, 1000, 1499, 1500, 1999, 2000, 2500].map((ml) =>
        waterLevel(ml, goal),
      ),
    ).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("is empty without a usable goal", () => {
    expect(waterLevel(500, 0)).toBe(0);
  });
});

describe("history weeks", () => {
  it("finds the Monday of a Sunday, a Monday and across a year", () => {
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  it("builds full Monday-first weeks and stops at today", () => {
    const today = "2026-12-16";
    const weeks = toWeeks(eachDate(historyStart(today, 26), today));
    expect(weeks).toHaveLength(26);
    expect(weeks.slice(0, -1).every((week) => week.length === 7)).toBe(true);
    expect(weeks.every((week) => weekdayShort(week[0]) === "MON")).toBe(true);
    expect(weeks.at(-1)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
  });
});
