import { describe, expect, it } from "vitest";
import {
  planPositionForDate,
  sleepTrainingGuidance,
  weekDatesForOverview,
  weekOffGuidance,
  type SessionStatusRecord,
} from "./schedule";

describe("training schedule", () => {
  it("computes day 1, day 8, week 4, and month-end transitions", () => {
    const start = "2026-12-29";

    const day1 = planPositionForDate(start, "2026-12-29", []);
    expect(day1).toEqual({
      date: "2026-12-29",
      status: "active",
      planDay: 1,
      planWeek: 1,
      phase: 1,
      paused: false,
      activeDays: 0,
    });

    // Across month/year end: 2026-12-29 -> 2027-01-01 is 3 days later -> Day 4
    const newYear = planPositionForDate(start, "2027-01-01", []);
    expect(newYear).toMatchObject({
      planDay: 4,
      planWeek: 1,
      phase: 1,
    });

    // Day 8 -> Week 2 Day 1
    const day8 = planPositionForDate(start, "2027-01-05", []);
    expect(day8).toMatchObject({
      planDay: 1,
      planWeek: 2,
      phase: 1,
    });

    // Day 22 (activeDays = 21) -> Week 4 Day 1 (Phase 2)
    const week4 = planPositionForDate(start, "2027-01-19", []);
    expect(week4).toMatchObject({
      planDay: 1,
      planWeek: 4,
      phase: 2,
    });
  });

  it("handles dates before planStartDate and across a week-off pause", () => {
    const start = "2026-12-01";
    const pauses = [
      { startDate: "2026-12-03", endDate: "2026-12-09", reason: "deload" as const },
    ];

    expect(planPositionForDate(start, "2026-11-30", pauses)).toMatchObject({
      status: "before-start",
      planDay: null,
      planWeek: null,
    });

    expect(planPositionForDate(start, "2026-12-02", pauses)).toMatchObject({
      planDay: 2,
      planWeek: 1,
    });

    expect(planPositionForDate(start, "2026-12-05", pauses)).toMatchObject({
      status: "paused",
      paused: true,
      planDay: null,
      planWeek: null,
    });

    // Resumes at Day 3 on 2026-12-10 after the 7-day pause
    expect(planPositionForDate(start, "2026-12-10", pauses)).toMatchObject({
      status: "active",
      paused: false,
      planDay: 3,
      planWeek: 1,
    });
  });

  it("marks missed days without reshuffling subsequent days", () => {
    const start = "2026-12-01";
    const today = "2026-12-05"; // Day 5
    const sessions: SessionStatusRecord[] = [
      { date: "2026-12-01", status: "done" }, // Day 1 done
      // 2026-12-02 (Day 2 legs) was missed (no row)
      // 2026-12-03 (Day 3 rest)
      { date: "2026-12-04", status: "skipped" }, // Day 4 explicitly skipped
      { date: "2026-12-05", status: "active" }, // Day 5 in progress
    ];

    const overview = weekDatesForOverview({
      planStartDate: start,
      today,
      pauses: [],
      sessions,
    });

    expect(overview.rows).toHaveLength(7);
    expect(overview.rows.map((r) => [r.planDay, r.displayStatus])).toEqual([
      [1, "done"],
      [2, "missed"],
      [3, "rest"],
      [4, "missed"],
      [5, "in_progress"],
      [6, "planned"],
      [7, "planned"],
    ]);
    expect(overview.rows[1].isLegDay).toBe(true);
    expect(overview.todayRow?.date).toBe("2026-12-05");
    expect(overview.nextSessionRow?.date).toBe("2026-12-06");
  });

  it("shifts the overview dates by a pause length", () => {
    const start = "2026-12-01";
    const pauses = [
      { startDate: "2026-12-03", endDate: "2026-12-09", reason: "deload" as const },
    ];
    const overview = weekDatesForOverview({
      planStartDate: start,
      today: "2026-12-10",
      pauses,
      sessions: [],
    });

    const activeDays = overview.rows.filter((r) => !r.paused);
    expect(activeDays.map((r) => [r.date, r.planDay])).toEqual([
      ["2026-12-01", 1],
      ["2026-12-02", 2],
      ["2026-12-10", 3],
      ["2026-12-11", 4],
      ["2026-12-12", 5],
      ["2026-12-13", 6],
      ["2026-12-14", 7],
    ]);
  });

  it("computes week-off suggestions at week 10 and urges at week 16", () => {
    expect(weekOffGuidance("2026-01-01", "2026-03-04", [])).toMatchObject({
      level: "none",
      weeksSinceBreak: 9,
    });
    expect(weekOffGuidance("2026-01-01", "2026-03-05", [])).toMatchObject({
      level: "suggest",
      weeksSinceBreak: 10,
    });
    expect(weekOffGuidance("2026-01-01", "2026-04-16", [])).toMatchObject({
      level: "urge",
      weeksSinceBreak: 16,
    });

    // A sick pause resets the counter
    expect(
      weekOffGuidance("2026-01-01", "2026-04-16", [
        { startDate: "2026-03-20", endDate: "2026-03-26", reason: "sick" },
      ]),
    ).toMatchObject({
      level: "none",
    });
  });

  it("computes short-sleep training guidance", () => {
    expect(sleepTrainingGuidance([])).toBeNull();
    expect(
      sleepTrainingGuidance([{ date: "2026-12-20", asleepMin: 340 }]),
    ).toEqual({
      level: "caution",
      message: "Train, but don't go all-out.",
    });
    expect(
      sleepTrainingGuidance([
        { date: "2026-12-20", asleepMin: 350 },
        { date: "2026-12-19", asleepMin: 360 },
      ]),
    ).toEqual({
      level: "rest",
      message: "Walk or stretch today.",
    });
    expect(
      sleepTrainingGuidance([
        { date: "2026-12-20", asleepMin: 450 },
        { date: "2026-12-19", asleepMin: 340 },
      ]),
    ).toBeNull();
  });
});
