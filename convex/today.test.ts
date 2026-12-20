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
  planStartDate: "2026-12-19",
  glassMl: 250,
  waterGoal: 8,
  waterMax: 10,
  surplusMin: 200,
  surplusMax: 400,
  timeZone: "Asia/Kolkata",
};

describe("convex/today", () => {
  it("rejects signed-out calls", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.query(api.today.overview, { today: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
  });

  it("aggregates signal band, water, calories, sleep, vitals, and today's training session", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });
    const asBob = t.withIdentity({ subject: "user_bob" });

    await asAlice.mutation(api.profiles.save, profileArgs);
    await asBob.mutation(api.profiles.save, profileArgs);

    const waterAt = Date.parse("2026-12-20T03:00:00.000Z"); // 08:30 IST -> slot 17
    const mealAt = Date.parse("2026-12-20T07:30:00.000Z"); // 13:00 IST -> slot 26
    const setAt = Date.parse("2026-12-20T12:00:00.000Z"); // 17:30 IST -> slot 35

    await asAlice.mutation(api.water.add, { at: waterAt, ml: 250 });
    await asAlice.mutation(api.meals.logManual, {
      date: "2026-12-20",
      at: mealAt,
      meal: "lunch",
      name: "Oats & whey",
      nutrients: {
        kcal: 540,
        protein: 38,
        carbs: 62,
        fat: 14,
        fibre: null,
        sugar: null,
        satFat: null,
        sodium: null,
        calcium: null,
        iron: null,
        potassium: null,
      },
    });
    await asAlice.mutation(api.sleep.save, {
      startAt: Date.parse("2026-12-19T18:10:00.000Z"), // 23:40 IST
      endAt: Date.parse("2026-12-20T01:40:00.000Z"), // 07:10 IST
      deepMin: 80,
      lightMin: 250,
      remMin: 100,
      awakeMin: 20,
      wakeups: 1,
      segments: [],
    });
    await asAlice.mutation(api.vitals.saveDailyVitals, {
      date: "2026-12-20",
      steps: 8420,
      avgHr: 68,
    });
    await asAlice.mutation(api.training.logSet, {
      date: "2026-12-20",
      at: setAt,
      exerciseId: "quad-squat",
      variation: "Goblet squat (5 kg)",
      weightKg: 5,
      reps: 12,
      warmup: false,
      toFailure: false,
      painful: false,
    });

    // Bob's data must not appear in Alice's overview
    await asBob.mutation(api.water.add, { at: waterAt, ml: 500 });

    const overview = await asAlice.query(api.today.overview, {
      today: "2026-12-20",
    });

    expect(overview.water.totalMl).toBe(250);
    expect(overview.calories.summary.total.kcal).toBe(540);
    expect(overview.calories.target.isRest).toBe(false);
    expect(overview.sleep.asleepMin).toBe(430);
    expect(overview.vitals.todayVitals?.steps).toBe(8420);
    expect(overview.training.position).toMatchObject({
      status: "active",
      planDay: 2,
      planWeek: 1,
    });
    expect(overview.training.displayStatus).toBe("in_progress");
    expect(overview.training.workSetsLogged).toBe(1);
    expect(overview.signalBand.inputCount).toBe(2);
    expect(overview.signalBand.outputCount).toBe(1);
    expect(overview.signalBand.days[6].input?.[17]).toBe(1);
    expect(overview.signalBand.days[6].input?.[26]).toBe(1);
    expect(overview.signalBand.days[6].output?.[35]).toBe(1);
  });
});
