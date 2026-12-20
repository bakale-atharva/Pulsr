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
  planStartDate: "2026-12-20",
  glassMl: 250,
  waterGoal: 8,
  waterMax: 10,
  surplusMin: 200,
  surplusMax: 400,
  timeZone: "Asia/Kolkata",
};

async function setup(t: ReturnType<typeof convexTest>) {
  const as = t.withIdentity({ subject: "user_alice" });
  await as.mutation(api.profiles.save, profileArgs);
  return as;
}

describe("water auth", () => {
  it("rejects signed-out reads and writes", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.query(api.water.day, { date: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.query(api.water.range, { startDate: "2026-12-20", endDate: "2026-12-21" }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 6, 0, 0), ml: 250 }),
    ).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.water.undoLast, { date: "2026-12-20" }),
    ).rejects.toThrow("Not signed in");

    const as = t.withIdentity({ subject: "user_alice" });
    await as.mutation(api.profiles.save, profileArgs);
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 6, 0, 0),
      ml: 250,
    });
    const day = await as.query(api.water.day, { date: "2026-12-19" });
    await expect(
      t.mutation(api.water.remove, { id: day[0]._id }),
    ).rejects.toThrow("Not signed in");
  });
});

describe("water.add", () => {
  it("derives the date from the timestamp in the profile timezone", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);

    // 2026-12-21 20:00 UTC is 2026-12-22 01:30 in Asia/Kolkata (UTC+5:30),
    // so the entry stays on its own local day.
    const added = await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 21, 20, 0, 0),
      ml: 250,
    });
    expect(added).toMatchObject({
      date: "2026-12-22",
      ml: 250,
      userId: "user_alice",
    });

    const day = await as.query(api.water.day, { date: "2026-12-22" });
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({
      ml: 250,
      at: Date.UTC(2026, 11, 21, 20, 0, 0),
    });
    const otherDay = await as.query(api.water.day, { date: "2026-12-21" });
    expect(otherDay).toHaveLength(0);
  });

  it("rejects a missing profile", async () => {
    const t = convexTest(schema, modules);
    const as = t.withIdentity({ subject: "user_bob" });
    await expect(
      as.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 6, 0, 0), ml: 250 }),
    ).rejects.toThrow("Set up your profile first");
  });

  it("rejects a non-positive ml", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await expect(
      as.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 6, 0, 0), ml: 0 }),
    ).rejects.toThrow("ml");
    await expect(
      as.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 6, 0, 0), ml: -5 }),
    ).rejects.toThrow("ml");
  });

  it("rejects entries beyond the daily maximum", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    const base = Date.UTC(2026, 11, 19, 6, 0, 0);
    for (let i = 0; i < 10; i += 1) {
      await as.mutation(api.water.add, { at: base + i * 60_000, ml: 250 });
    }
    await expect(
      as.mutation(api.water.add, { at: base + 30 * 60_000, ml: 250 }),
    ).rejects.toThrow("limit");
  });

  it("keeps stored ml when the glass size changes", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 6, 0, 0),
      ml: 250,
    });
    await as.mutation(api.profiles.save, { ...profileArgs, glassMl: 300 });
    const day = await as.query(api.water.day, { date: "2026-12-19" });
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ ml: 250 });
  });
});

describe("water.day", () => {
  it("returns the day's entries ordered by at", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await as.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 8, 0, 0), ml: 250 });
    await as.mutation(api.water.add, { at: Date.UTC(2026, 11, 19, 6, 0, 0), ml: 250 });
    const day = await as.query(api.water.day, { date: "2026-12-19" });
    expect(day.map((entry: { at: number }) => entry.at)).toEqual([
      Date.UTC(2026, 11, 19, 6, 0, 0),
      Date.UTC(2026, 11, 19, 8, 0, 0),
    ]);
  });
});

describe("water.undoLast", () => {
  it("removes the entry with the latest at", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 6, 0, 0),
      ml: 250,
    });
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 8, 0, 0),
      ml: 250,
    });
    const removed = await as.mutation(api.water.undoLast, {
      date: "2026-12-19",
    });
    expect(removed).toMatchObject({ ml: 250 });
    const day = await as.query(api.water.day, { date: "2026-12-19" });
    expect(day).toHaveLength(1);
  });
});

describe("water.remove", () => {
  it("deletes an entry by id", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 6, 0, 0),
      ml: 250,
    });
    const day = await as.query(api.water.day, { date: "2026-12-19" });
    await as.mutation(api.water.remove, { id: day[0]._id });
    const remaining = await as.query(api.water.day, { date: "2026-12-19" });
    expect(remaining).toHaveLength(0);
  });

  it("refuses to delete another user's entry", async () => {
    const t = convexTest(schema, modules);
    const asAlice = await setup(t);
    const bob = t.withIdentity({ subject: "user_bob" });
    await asAlice.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 19, 6, 0, 0),
      ml: 250,
    });
    const day = await asAlice.query(api.water.day, { date: "2026-12-19" });
    await expect(bob.mutation(api.water.remove, { id: day[0]._id })).rejects.toThrow();
    const bobDay = await bob.query(api.water.day, { date: "2026-12-19" });
    expect(bobDay).toHaveLength(0);
  });
});

describe("water.range", () => {
  it("returns per-day totals for every day in the range", async () => {
    const t = convexTest(schema, modules);
    const as = await setup(t);
    await as.mutation(api.water.add, {
      at: Date.UTC(2026, 11, 21, 6, 0, 0),
      ml: 250,
    });
    const rows = await as.query(api.water.range, {
      startDate: "2026-12-20",
      endDate: "2026-12-22",
    });
    expect(rows).toEqual([
      { date: "2026-12-20", totalMl: 0, count: 0 },
      { date: "2026-12-21", totalMl: 250, count: 1 },
      { date: "2026-12-22", totalMl: 0, count: 0 },
    ]);
  });
});
