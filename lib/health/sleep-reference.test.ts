import { describe, expect, it } from "vitest";
import {
  SLEEP_ESTIMATE_DISCLAIMER,
  SLEEP_REFERENCES,
  SLEEP_STAGE_TYPICAL_RANGES,
  averageWakeups,
  bedtimeOffsetMinutes,
  computeAsleepMinutes,
  computeStagePercentages,
  epochMsToLocalDateTime,
  estimateSleepCycles,
  findOverlappingSegmentIndices,
  formatBedtimeOffset,
  localDateTimeToEpochMs,
  resolveClockTimeInNight,
  sleepTrainingGuidance,
  summarizeBedtimeRegularity,
  summarizeSegments,
  validateAndSortSleepNight,
  wakingDateFromEndAt,
} from "./sleep-reference";

describe("sleep reference data", () => {
  it("stores every reference value with an authoritative source URL", () => {
    expect(SLEEP_REFERENCES.length).toBeGreaterThanOrEqual(7);
    for (const ref of SLEEP_REFERENCES) {
      expect(ref.source.name.length).toBeGreaterThan(0);
      expect(ref.source.url).toMatch(/^https:\/\//);
    }

    expect(SLEEP_STAGE_TYPICAL_RANGES.deep).toMatchObject({
      minPct: 13,
      maxPct: 23,
    });
    expect(SLEEP_STAGE_TYPICAL_RANGES.rem).toMatchObject({
      minPct: 20,
      maxPct: 25,
    });
    expect(SLEEP_STAGE_TYPICAL_RANGES.light).toMatchObject({
      minPct: 47,
      maxPct: 60,
    });
    expect(SLEEP_ESTIMATE_DISCLAIMER).toBe(
      "Watch sleep stages are estimates, not a diagnosis.",
    );
  });

  it("computes percentages from time asleep excluding awake time", () => {
    // 60 deep + 240 light + 100 rem = 400 min asleep; 50 min awake is excluded.
    expect(
      computeAsleepMinutes({ deepMin: 60, lightMin: 240, remMin: 100 }),
    ).toBe(400);

    expect(
      computeStagePercentages({ deepMin: 60, lightMin: 240, remMin: 100 }),
    ).toEqual({
      asleepMin: 400,
      deepPct: 15,
      lightPct: 60,
      remPct: 25,
    });

    expect(estimateSleepCycles(450)).toBe(5);
    expect(estimateSleepCycles(425)).toBe(4.7);
  });

  it("assigns a 23:40 to 07:10 night to its waking date in the profile timezone", () => {
    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    expect(wakingDateFromEndAt(endAt, "Asia/Kolkata")).toBe("2026-12-20");
    expect(epochMsToLocalDateTime(startAt, "Asia/Kolkata")).toEqual({
      date: "2026-12-19",
      time: "23:40",
    });
    expect(epochMsToLocalDateTime(endAt, "Asia/Kolkata")).toEqual({
      date: "2026-12-20",
      time: "07:10",
    });
  });

  it("rejects ends before starts and overlapping segments while allowing touching segments", () => {
    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const mid1 = localDateTimeToEpochMs("2026-12-20", "01:00", "Asia/Kolkata");
    const mid2 = localDateTimeToEpochMs("2026-12-20", "02:00", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    expect(() =>
      validateAndSortSleepNight({
        startAt: endAt,
        endAt: startAt,
        deepMin: 60,
        lightMin: 200,
        remMin: 90,
        awakeMin: 10,
        wakeups: 1,
        segments: [],
      }),
    ).toThrow(/after start time/i);

    expect(() =>
      validateAndSortSleepNight({
        startAt,
        endAt,
        deepMin: 60,
        lightMin: 200,
        remMin: 90,
        awakeMin: 10,
        wakeups: 1,
        segments: [
          { stage: "light", startAt, endAt: mid2 },
          { stage: "deep", startAt: mid1, endAt },
        ],
      }),
    ).toThrow(/overlap/i);

    expect(() =>
      validateAndSortSleepNight({
        startAt,
        endAt,
        deepMin: 60,
        lightMin: 200,
        remMin: 90,
        awakeMin: 10,
        wakeups: 1,
        segments: [{ stage: "deep", startAt: mid2, endAt: mid1 }],
      }),
    ).toThrow(/after its start time/i);

    // Unsorted touching segments sort cleanly
    const sorted = validateAndSortSleepNight({
      startAt,
      endAt,
      deepMin: 60,
      lightMin: 200,
      remMin: 90,
      awakeMin: 10,
      wakeups: 1,
      segments: [
        { stage: "rem", startAt: mid1, endAt },
        { stage: "light", startAt, endAt: mid1 },
      ],
    });
    expect(sorted).toHaveLength(2);
    expect(sorted[0].stage).toBe("light");
    expect(sorted[1].stage).toBe("rem");
  });

  it("computes bedtime regularity across midnight without wrap-around errors", () => {
    const t1 = localDateTimeToEpochMs("2026-12-18", "23:40", "Asia/Kolkata");
    const t2 = localDateTimeToEpochMs("2026-12-19", "00:20", "Asia/Kolkata");

    expect(bedtimeOffsetMinutes(t1, "Asia/Kolkata")).toBe(-20);
    expect(bedtimeOffsetMinutes(t2, "Asia/Kolkata")).toBe(20);
    expect(formatBedtimeOffset(-20)).toBe("23:40");
    expect(formatBedtimeOffset(0)).toBe("00:00");
    expect(formatBedtimeOffset(20)).toBe("00:20");

    const summary = summarizeBedtimeRegularity(
      [
        { date: "2026-12-19", startAt: t1 },
        { date: "2026-12-20", startAt: t2 },
      ],
      "Asia/Kolkata",
    );
    expect(summary).toMatchObject({
      count: 2,
      avgOffsetMin: 0,
      avgBedtime: "00:00",
      earliestBedtime: "23:40",
      latestBedtime: "00:20",
      spreadStdDevMin: 20,
    });
  });

  it("computes 14-night average wakeups and short-sleep guidance", () => {
    expect(averageWakeups([])).toBeNull();
    expect(averageWakeups([{ wakeups: 1 }, { wakeups: 2 }])).toBe(1.5);

    expect(
      sleepTrainingGuidance([{ date: "2026-12-20", asleepMin: 350 }]),
    ).toEqual({
      level: "caution",
      message: "Train, but don't go all-out.",
    });

    // Non-consecutive nights do not trigger "two or more in a row"
    expect(
      sleepTrainingGuidance([
        { date: "2026-12-20", asleepMin: 350 },
        { date: "2026-12-18", asleepMin: 350 },
      ]),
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
  });

  it("resolves clock times across midnight, summarizes segments, and detects overlaps", () => {
    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    expect(
      resolveClockTimeInNight("23:55", startAt, endAt, "Asia/Kolkata"),
    ).toBe(localDateTimeToEpochMs("2026-12-19", "23:55", "Asia/Kolkata"));
    expect(
      resolveClockTimeInNight("01:15", startAt, endAt, "Asia/Kolkata"),
    ).toBe(localDateTimeToEpochMs("2026-12-20", "01:15", "Asia/Kolkata"));

    const segments = [
      {
        stage: "light" as const,
        startAt,
        endAt: localDateTimeToEpochMs("2026-12-20", "01:40", "Asia/Kolkata"),
      },
      {
        stage: "deep" as const,
        startAt: localDateTimeToEpochMs("2026-12-20", "01:20", "Asia/Kolkata"),
        endAt: localDateTimeToEpochMs("2026-12-20", "02:20", "Asia/Kolkata"),
      },
      {
        stage: "awake" as const,
        startAt: localDateTimeToEpochMs("2026-12-20", "02:20", "Asia/Kolkata"),
        endAt: localDateTimeToEpochMs("2026-12-20", "02:30", "Asia/Kolkata"),
      },
    ];
    expect(findOverlappingSegmentIndices(segments)).toEqual(new Set([0, 1]));
    expect(summarizeSegments(segments)).toEqual({
      deepMin: 60,
      lightMin: 120,
      remMin: 0,
      awakeMin: 10,
      wakeups: 1,
    });
  });
});
