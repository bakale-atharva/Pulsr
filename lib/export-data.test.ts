import { describe, expect, it } from "vitest";
import {
  buildExportFilename,
  countExportedRecords,
  DELETE_ALL_CONFIRMATION,
  matchesDeleteConfirmation,
} from "./export-data";

describe("export-data helpers", () => {
  it("requires exact typed confirmation", () => {
    expect(matchesDeleteConfirmation(DELETE_ALL_CONFIRMATION)).toBe(true);
    expect(matchesDeleteConfirmation("  DELETE ALL  ")).toBe(true);
    expect(matchesDeleteConfirmation("delete all")).toBe(false);
    expect(matchesDeleteConfirmation("DELETE")).toBe(false);
  });

  it("formats export filename and counts records across all tables", () => {
    expect(buildExportFilename("2026-12-20")).toBe("pulsr-export-2026-12-20.json");
    expect(
      countExportedRecords({
        profile: { weightKg: 53.7 },
        bodyWeights: [1],
        waterEntries: [1, 2],
        dailyVitals: [],
        sleepNights: [1],
        foods: [1, 2, 3],
        recipes: [],
        mealEntries: [1],
        workoutSessions: [],
        setLogs: [1, 2],
        cardioLogs: [],
        planPauses: [1],
      }),
    ).toBe(12);
  });
});
