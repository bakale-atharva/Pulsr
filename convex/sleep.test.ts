import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { localDateTimeToEpochMs } from "../lib/health/sleep-reference";

type ViteImportMeta = ImportMeta & {
  glob: (pattern: string) => Record<string, () => Promise<unknown>>;
};

const modules = (import.meta as ViteImportMeta).glob("./**/*.ts");

const profileArgs = {
  birthDate: "2008-01-13",
  hrFormula: "men" as const,
  weightKg: 53.7,
  bodyFatPct: 18,
  planStartDate: "2026-12-01",
  glassMl: 250,
  waterGoal: 8,
  waterMax: 10,
  surplusMin: 200,
  surplusMax: 400,
  timeZone: "Asia/Kolkata",
};

async function setup(t: ReturnType<typeof convexTest>, subject = "user_alice") {
  const as = t.withIdentity({ subject });
  await as.mutation(api.profiles.save, profileArgs);
  return as;
}

describe("sleep backend", () => {
  it("rejects signed-out calls for every public query and mutation", async () => {
    const t = convexTest(schema, modules);
    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    await expect(
      t.query(api.sleep.night, { date: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.sleep.range, {
        startDate: "2026-12-01",
        endDate: "2026-12-20",
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.sleep.overview, { today: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.sleep.shortSleepGuidance, { date: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.sleep.save, {
        startAt,
        endAt,
        deepMin: 70,
        lightMin: 240,
        remMin: 100,
        awakeMin: 40,
        wakeups: 2,
        segments: [],
      }),
    ).rejects.toThrow("Not signed in");
  });

  it("blocks cross-user reads, edits, and deletes", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t, "user_alice");
    const bob = await setup(t, "user_bob");

    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    const created = await alice.mutation(api.sleep.save, {
      startAt,
      endAt,
      deepMin: 70,
      lightMin: 240,
      remMin: 100,
      awakeMin: 40,
      wakeups: 2,
      segments: [],
    });
    expect(created).not.toBeNull();
    if (!created) return;

    expect(await bob.query(api.sleep.night, { date: "2026-12-20" })).toBeNull();
    expect(
      await bob.query(api.sleep.range, {
        startDate: "2026-12-19",
        endDate: "2026-12-21",
      }),
    ).toEqual([]);

    await expect(
      bob.mutation(api.sleep.save, {
        id: created._id,
        startAt,
        endAt,
        deepMin: 80,
        lightMin: 240,
        remMin: 100,
        awakeMin: 30,
        wakeups: 1,
        segments: [],
      }),
    ).rejects.toThrow("Not found");

    await expect(
      bob.mutation(api.sleep.remove, { id: created._id }),
    ).rejects.toThrow("Not found");
  });

  it("saves a 23:40 to 07:10 night under the waking date and allows editing without duplicates", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t, "user_alice");

    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    const saved = await alice.mutation(api.sleep.save, {
      startAt,
      endAt,
      deepMin: 75,
      lightMin: 250,
      remMin: 100,
      awakeMin: 25,
      wakeups: 1,
      segments: [],
    });
    expect(saved?.date).toBe("2026-12-20");
    expect(saved?.segments).toEqual([]);

    // Re-saving for the same waking date updates the single row
    const updated = await alice.mutation(api.sleep.save, {
      startAt,
      endAt,
      deepMin: 80,
      lightMin: 250,
      remMin: 105,
      awakeMin: 15,
      wakeups: 0,
      segments: [
        {
          stage: "light",
          startAt,
          endAt: localDateTimeToEpochMs("2026-12-20", "01:00", "Asia/Kolkata"),
        },
        {
          stage: "deep",
          startAt: localDateTimeToEpochMs("2026-12-20", "01:00", "Asia/Kolkata"),
          endAt: localDateTimeToEpochMs("2026-12-20", "02:20", "Asia/Kolkata"),
        },
      ],
    });
    expect(updated?._id).toBe(saved?._id);
    expect(updated?.deepMin).toBe(80);
    expect(updated?.segments).toHaveLength(2);

    const rows = await alice.query(api.sleep.range, {
      startDate: "2026-12-19",
      endDate: "2026-12-20",
    });
    expect(rows).toHaveLength(1);
  });

  it("rejects overlapping segments and ends before starts", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t, "user_alice");

    const startAt = localDateTimeToEpochMs("2026-12-19", "23:40", "Asia/Kolkata");
    const mid1 = localDateTimeToEpochMs("2026-12-20", "01:00", "Asia/Kolkata");
    const mid2 = localDateTimeToEpochMs("2026-12-20", "02:00", "Asia/Kolkata");
    const endAt = localDateTimeToEpochMs("2026-12-20", "07:10", "Asia/Kolkata");

    await expect(
      alice.mutation(api.sleep.save, {
        startAt: endAt,
        endAt: startAt,
        deepMin: 60,
        lightMin: 200,
        remMin: 90,
        awakeMin: 10,
        wakeups: 1,
        segments: [],
      }),
    ).rejects.toThrow(/after start time/i);

    await expect(
      alice.mutation(api.sleep.save, {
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
    ).rejects.toThrow(/overlap/i);

    await expect(
      alice.mutation(api.sleep.save, {
        startAt,
        endAt,
        deepMin: 60,
        lightMin: 200,
        remMin: 90,
        awakeMin: 10,
        wakeups: 1,
        segments: [{ stage: "rem", startAt: mid2, endAt: mid1 }],
      }),
    ).rejects.toThrow(/after its start time/i);
  });

  it("exposes short-sleep guidance and 14-night wakeup average", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t, "user_alice");

    // Night 1 (2026-12-19): 350 min asleep (< 420), 3 wakeups
    await alice.mutation(api.sleep.save, {
      startAt: localDateTimeToEpochMs("2026-12-19", "00:30", "Asia/Kolkata"),
      endAt: localDateTimeToEpochMs("2026-12-19", "06:30", "Asia/Kolkata"),
      deepMin: 60,
      lightMin: 210,
      remMin: 80,
      awakeMin: 10,
      wakeups: 3,
      segments: [],
    });

    expect(
      await alice.query(api.sleep.shortSleepGuidance, { date: "2026-12-19" }),
    ).toEqual({
      level: "caution",
      message: "Train, but don't go all-out.",
    });

    // Night 2 (2026-12-20): 360 min asleep (< 420), 1 wakeup
    await alice.mutation(api.sleep.save, {
      startAt: localDateTimeToEpochMs("2026-12-20", "00:30", "Asia/Kolkata"),
      endAt: localDateTimeToEpochMs("2026-12-20", "06:40", "Asia/Kolkata"),
      deepMin: 65,
      lightMin: 215,
      remMin: 80,
      awakeMin: 10,
      wakeups: 1,
      segments: [],
    });

    expect(
      await alice.query(api.sleep.shortSleepGuidance, { date: "2026-12-20" }),
    ).toEqual({
      level: "rest",
      message: "Walk or stretch today.",
    });

    const overview = await alice.query(api.sleep.overview, {
      today: "2026-12-20",
      windowDays: 14,
    });
    expect(overview.avg14Wakeups).toBe(2);
    expect(overview.sleepNote).toEqual({
      level: "rest",
      message: "Walk or stretch today.",
    });
    expect(overview.latestNight?.date).toBe("2026-12-20");
  });
});
