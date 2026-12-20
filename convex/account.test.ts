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

describe("convex/account", () => {
  it("rejects signed-out export and deleteAll", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.account.exportAll)).rejects.toThrow("Not signed in");
    await expect(
      t.mutation(api.account.deleteAll, { confirmation: "DELETE ALL" }),
    ).rejects.toThrow("Not signed in");
  });

  it("exports all caller tables and isolates other users", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });
    const asBob = t.withIdentity({ subject: "user_bob" });

    await asAlice.mutation(api.profiles.save, profileArgs);
    await asBob.mutation(api.profiles.save, { ...profileArgs, weightKg: 72 });

    await asAlice.mutation(api.water.add, {
      at: Date.parse("2026-12-20T04:00:00.000Z"),
      ml: 250,
    });
    await asBob.mutation(api.water.add, {
      at: Date.parse("2026-12-20T04:00:00.000Z"),
      ml: 500,
    });

    const aliceExport = await asAlice.query(api.account.exportAll);
    expect(aliceExport.version).toBe(1);
    expect(aliceExport.profile?.weightKg).toBe(53.7);
    expect(aliceExport.waterEntries).toHaveLength(1);
    expect(aliceExport.waterEntries[0].ml).toBe(250);
  });

  it("requires typed confirmation and deletes only caller rows", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({ subject: "user_alice" });
    const asBob = t.withIdentity({ subject: "user_bob" });

    await asAlice.mutation(api.profiles.save, profileArgs);
    await asBob.mutation(api.profiles.save, profileArgs);

    await asAlice.mutation(api.water.add, {
      at: Date.parse("2026-12-20T04:00:00.000Z"),
      ml: 250,
    });
    await asAlice.mutation(api.vitals.logBodyWeight, {
      date: "2026-12-20",
      kg: 54.0,
    });
    await asBob.mutation(api.water.add, {
      at: Date.parse("2026-12-20T04:00:00.000Z"),
      ml: 300,
    });

    await expect(
      asAlice.mutation(api.account.deleteAll, { confirmation: "delete all" }),
    ).rejects.toThrow("DELETE ALL");

    const result = await asAlice.mutation(api.account.deleteAll, {
      confirmation: "DELETE ALL",
    });
    expect(result.deleted).toBe(3);

    const aliceExportAfter = await asAlice.query(api.account.exportAll);
    expect(aliceExportAfter.profile).toBeNull();
    expect(aliceExportAfter.waterEntries).toHaveLength(0);
    expect(aliceExportAfter.bodyWeights).toHaveLength(0);

    const bobExportAfter = await asBob.query(api.account.exportAll);
    expect(bobExportAfter.profile).not.toBeNull();
    expect(bobExportAfter.waterEntries).toHaveLength(1);
  });
});
