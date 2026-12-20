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

describe("profiles auth", () => {
  it("rejects signed-out reads and writes", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.profiles.get)).rejects.toThrow("Not signed in");
    await expect(t.mutation(api.profiles.save, profileArgs)).rejects.toThrow("Not signed in");
  });

  it("lets a signed-in user create and update their profile", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });

    expect(await asAlice.query(api.profiles.get)).toBeNull();

    await asAlice.mutation(api.profiles.save, profileArgs);
    const created = await asAlice.query(api.profiles.get);
    expect(created).toMatchObject({ ...profileArgs, userId: "user_alice" });

    await asAlice.mutation(api.profiles.save, { ...profileArgs, weightKg: 60, calorieOverride: 2600 });
    const updated = await asAlice.query(api.profiles.get);
    expect(updated).toMatchObject({
      userId: "user_alice",
      weightKg: 60,
      calorieOverride: 2600,
    });

    await asAlice.mutation(api.profiles.save, profileArgs);
    const cleared = await asAlice.query(api.profiles.get);
    expect(cleared).not.toHaveProperty("calorieOverride");

    const rows = await t.run(async (ctx) => ctx.db.query("profiles").collect());
    expect(rows).toHaveLength(1);
  });

  it("keeps one user's rows invisible to another user", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });
    const asBob = t.withIdentity({ subject: "user_bob" });

    await asAlice.mutation(api.profiles.save, profileArgs);
    expect(await asBob.query(api.profiles.get)).toBeNull();

    await asBob.mutation(api.profiles.save, { ...profileArgs, weightKg: 80 });
    const alice = await asAlice.query(api.profiles.get);
    const bob = await asBob.query(api.profiles.get);
    expect(alice?.weightKg).toBe(53.7);
    expect(alice?.userId).toBe("user_alice");
    expect(bob?.weightKg).toBe(80);
    expect(bob?.userId).toBe("user_bob");
  });

  it("rejects invalid profile fields", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });
    await expect(
      asAlice.mutation(api.profiles.save, { ...profileArgs, birthDate: "2026-02-30" }),
    ).rejects.toThrow("birth date");
    await expect(
      asAlice.mutation(api.profiles.save, { ...profileArgs, surplusMin: 500 }),
    ).rejects.toThrow("Surplus");
    await expect(
      asAlice.mutation(api.profiles.save, { ...profileArgs, timeZone: "Mars/Olympus" }),
    ).rejects.toThrow("timezone");
  });
});
