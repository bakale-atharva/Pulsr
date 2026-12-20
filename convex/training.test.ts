import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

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

describe("training & vitals auth", () => {
  it("rejects signed-out calls for every public query and mutation", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.query(api.training.overview, { today: "2026-12-02" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.training.day, { date: "2026-12-02" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.training.history, {
        startDate: "2026-12-01",
        endDate: "2026-12-07",
        today: "2026-12-07",
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.training.startOrResumeSession, {
        date: "2026-12-02",
        startedAt: Date.UTC(2026, 11, 2, 7, 0),
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.training.logSet, {
        date: "2026-12-02",
        at: Date.UTC(2026, 11, 2, 7, 10),
        exerciseId: "quad-squat",
        variation: "Goblet squat (5 kg)",
        weightKg: 5,
        reps: 12,
        warmup: false,
        toFailure: true,
        painful: false,
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.training.logCardio, {
        date: "2026-12-01",
        at: Date.UTC(2026, 11, 1, 7, 10),
        activity: "Brisk walk",
        minutes: 45,
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.training.addPause, {
        startDate: "2026-12-10",
        endDate: "2026-12-16",
        reason: "deload",
      }),
    ).rejects.toThrow("Not signed in");

    await expect(
      t.query(api.vitals.day, { date: "2026-12-02" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.vitals.range, {
        startDate: "2026-12-01",
        endDate: "2026-12-07",
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.vitals.saveDailyVitals, {
        date: "2026-12-02",
        steps: 8500,
      }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.vitals.logBodyWeight, {
        date: "2026-12-02",
        kg: 54.1,
      }),
    ).rejects.toThrow("Not signed in");
  });

  it("blocks cross-user reads and deletes", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t, "user_alice");
    const bob = await setup(t, "user_bob");

    const setLog = await alice.mutation(api.training.logSet, {
      date: "2026-12-02",
      at: Date.UTC(2026, 11, 2, 7, 10),
      exerciseId: "quad-squat",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: 10,
      warmup: false,
      toFailure: false,
      painful: false,
    });
    const cardioLog = await alice.mutation(api.training.logCardio, {
      date: "2026-12-01",
      at: Date.UTC(2026, 11, 1, 7, 10),
      activity: "Jog",
      minutes: 30,
      avgHr: 128,
    });
    const pause = await alice.mutation(api.training.addPause, {
      startDate: "2026-12-10",
      endDate: "2026-12-16",
      reason: "deload",
    });
    const weight = await alice.mutation(api.vitals.logBodyWeight, {
      date: "2026-12-02",
      kg: 54.0,
    });

    await expect(
      bob.mutation(api.training.removeSet, { id: setLog!._id }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.mutation(api.training.removeCardio, { id: cardioLog!._id }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.mutation(api.training.removePause, { id: pause!._id }),
    ).rejects.toThrow("Not found");
    await expect(
      bob.mutation(api.vitals.removeBodyWeight, { id: weight!._id }),
    ).rejects.toThrow("Not found");

    const bobDay = await bob.query(api.training.day, { date: "2026-12-02" });
    expect(bobDay.setLogs).toHaveLength(0);
    const bobVitals = await bob.query(api.vitals.day, { date: "2026-12-02" });
    expect(bobVitals.weight).toBeNull();
  });
});

describe("training lifecycle and rules", () => {
  it("logs a full leg day, tracks set numbers, and computes progression", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t);

    // 2026-12-02 is Day 2 (Lift: legs) for planStartDate 2026-12-01
    const dayBefore = await alice.query(api.training.day, { date: "2026-12-02" });
    expect(dayBefore.position).toMatchObject({
      status: "active",
      planDay: 2,
      planWeek: 1,
      phase: 1,
    });
    expect(dayBefore.exercisesWithProgression.map((e) => e.exercise.id)).toEqual([
      "quad-squat",
      "quad-extension",
      "ham-rdl",
      "ham-curl",
      "calf-standing",
      "calf-seated",
    ]);

    await alice.mutation(api.training.logSet, {
      date: "2026-12-02",
      at: Date.UTC(2026, 11, 2, 7, 5),
      exerciseId: "quad-squat",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: 8,
      warmup: true,
      toFailure: false,
      painful: false,
    });
    const w1 = await alice.mutation(api.training.logSet, {
      date: "2026-12-02",
      at: Date.UTC(2026, 11, 2, 7, 10),
      exerciseId: "quad-squat",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: 12,
      warmup: false,
      toFailure: false,
      painful: false,
    });
    const w2 = await alice.mutation(api.training.logSet, {
      date: "2026-12-02",
      at: Date.UTC(2026, 11, 2, 7, 14),
      exerciseId: "quad-squat",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: 12,
      warmup: false,
      toFailure: false,
      painful: false,
    });
    expect(w1?.setNo).toBe(1);
    expect(w2?.setNo).toBe(2);

    await alice.mutation(api.training.completeSession, {
      date: "2026-12-02",
      endedAt: Date.UTC(2026, 11, 2, 7, 55),
      notes: "Solid form",
    });

    const dayAfter = await alice.query(api.training.day, { date: "2026-12-02" });
    expect(dayAfter.session?.status).toBe("done");
    expect(dayAfter.session?.notes).toBe("Solid form");

    // Next leg day (2026-12-09) shows last session's target to beat
    const nextLegDay = await alice.query(api.training.day, { date: "2026-12-09" });
    const squatNext = nextLegDay.exercisesWithProgression.find(
      (e) => e.exercise.id === "quad-squat",
    );
    expect(squatNext?.progression.lastTarget).toMatchObject({
      date: "2026-12-02",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: [12, 12],
    });
  });

  it("changes heart rate zones on 13 January", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t);

    const jan12 = await alice.query(api.training.day, { date: "2027-01-12" });
    expect(jan12.age).toBe(18);
    expect(jan12.zones.map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [117, 137],
      [147, 166],
      [176, 186],
    ]);

    const jan13 = await alice.query(api.training.day, { date: "2027-01-13" });
    expect(jan13.age).toBe(19);
    expect(jan13.zones.map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [117, 136],
      [146, 165],
      [175, 185],
    ]);
  });

  it("leaves following days intact on skip, and shifts them on a pause", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t);

    await alice.mutation(api.training.skipSession, {
      date: "2026-12-01",
      at: Date.UTC(2026, 11, 1, 9, 0),
    });

    const overviewAfterSkip = await alice.query(api.training.overview, {
      today: "2026-12-02",
    });
    expect(overviewAfterSkip.todayPosition).toMatchObject({
      planDay: 2,
      planWeek: 1,
    });
    expect(overviewAfterSkip.rows[0].displayStatus).toBe("missed");
    expect(overviewAfterSkip.rows[1].planDay).toBe(2);

    // Add a 7-day pause starting Dec 3 -> Dec 10 becomes Day 3 instead of Dec 3
    await alice.mutation(api.training.addPause, {
      startDate: "2026-12-03",
      endDate: "2026-12-09",
      reason: "deload",
    });

    const dec10 = await alice.query(api.training.day, { date: "2026-12-10" });
    expect(dec10.position).toMatchObject({
      status: "active",
      planDay: 3,
      planWeek: 1,
    });
  });

  it("saves vitals, body weight, mobility, and weekly check stats", async () => {
    const t = convexTest(schema, modules);
    const alice = await setup(t);

    await alice.mutation(api.vitals.saveDailyVitals, {
      date: "2026-12-01",
      steps: 7500,
      avgHr: 68,
    });
    await alice.mutation(api.vitals.saveDailyVitals, {
      date: "2026-12-02",
      steps: 10500,
    });
    // Updating only avgHr on Dec 2 preserves steps
    await alice.mutation(api.vitals.saveDailyVitals, {
      date: "2026-12-02",
      avgHr: 72,
    });

    const dec2Vitals = await alice.query(api.vitals.day, { date: "2026-12-02" });
    expect(dec2Vitals.vitals).toMatchObject({
      steps: 10500,
      avgHr: 72,
    });

    await alice.mutation(api.vitals.logBodyWeight, {
      date: "2026-12-02",
      kg: 54.2,
    });

    await alice.mutation(api.training.toggleMobility, {
      date: "2026-12-01",
      movementId: "sumo-squat-reach",
      at: Date.UTC(2026, 11, 1, 8, 0),
    });
    await alice.mutation(api.training.completeSession, {
      date: "2026-12-01",
      endedAt: Date.UTC(2026, 11, 1, 8, 30),
    });

    const overview = await alice.query(api.training.overview, {
      today: "2026-12-02",
    });
    expect(overview.weeklyCheck).toMatchObject({
      avgSteps: 9000,
      stepsDays: 2,
      sessionsDone: 1,
      sessionsMissed: 0,
      latestWeightKg: 54.2,
      latestWeightDate: "2026-12-02",
    });

    const history = await alice.query(api.training.history, {
      startDate: "2026-12-01",
      endDate: "2026-12-07",
      today: "2026-12-02",
    });
    expect(history.consistency).toHaveLength(7);
    expect(history.consistency[0].displayStatus).toBe("done");
  });
});
