import { describe, expect, it } from "vitest";
import {
  browserTimeZone,
  buildProfilePreview,
  defaultProfileForm,
  parseProfileForm,
  profileFormFromDoc,
  isValidTimeZone,
  type ProfileFormValues,
} from "./profile-form";

const filled: ProfileFormValues = {
  birthDate: "2008-01-13",
  hrFormula: "men",
  weightKg: "53.7",
  bodyFatPct: "18",
  planStartDate: "2026-12-20",
  glassMl: "250",
  waterGoal: "8",
  waterMax: "10",
  surplusMin: "200",
  surplusMax: "400",
  calorieOverride: "",
  timeZone: "Asia/Kolkata",
};

describe("profile form", () => {
  it("keeps defaults to non-body profile values only", () => {
    const defaults = defaultProfileForm("2026-12-20", "Asia/Kolkata");
    expect(defaults.birthDate).toBe("");
    expect(defaults.weightKg).toBe("");
    expect(defaults.bodyFatPct).toBe("");
    expect(defaults.calorieOverride).toBe("");
    expect(defaults.hrFormula).toBe("men");
    expect(defaults.planStartDate).toBe("2026-12-20");
    expect(defaults.glassMl).toBe("250");
    expect(defaults.waterGoal).toBe("8");
    expect(defaults.waterMax).toBe("10");
    expect(defaults.surplusMin).toBe("200");
    expect(defaults.surplusMax).toBe("400");
    expect(defaults.timeZone).toBe("Asia/Kolkata");
  });

  it("parses a complete profile and omits a blank override", () => {
    const result = parseProfileForm(filled, "2026-12-20");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile).toEqual({
      birthDate: "2008-01-13",
      hrFormula: "men",
      weightKg: 53.7,
      bodyFatPct: 18,
      planStartDate: "2026-12-20",
      glassMl: 250,
      waterGoal: 8,
      waterMax: 10,
      surplusMin: 200,
      surplusMax: 400,
      timeZone: "Asia/Kolkata",
    });
    expect(result.profile).not.toHaveProperty("calorieOverride");
  });

  it("includes a calorie override when typed", () => {
    const result = parseProfileForm(
      { ...filled, calorieOverride: "2555" },
      "2026-12-20",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile.calorieOverride).toBe(2555);
  });

  it("round-trips a saved profile into form strings", () => {
    const result = parseProfileForm(filled, "2026-12-20");
    if (!result.ok) throw new Error("expected valid profile");
    const form = profileFormFromDoc({
      ...result.profile,
      calorieOverride: 2555,
    });
    expect(form.weightKg).toBe("53.7");
    expect(form.bodyFatPct).toBe("18");
    expect(form.calorieOverride).toBe("2555");
    expect(profileFormFromDoc(result.profile).calorieOverride).toBe("");
  });

  it("builds the example targets and zones from typed values", () => {
    const preview = buildProfilePreview(filled, "2026-12-20");
    expect(preview.age).toBe(18);
    expect(preview.energy).not.toBeNull();
    expect(preview.energy?.training).toEqual({ min: 2480, max: 2680 });
    expect(preview.energy?.rest).toEqual({ min: 2020, max: 2220 });
    expect(preview.energy?.proteinG).toBe(97);
    expect(preview.energy?.usingOverride).toBe(false);
    expect(preview.zones?.map((zone) => [zone.minBpm, zone.maxBpm])).toEqual([
      [117, 137],
      [147, 166],
      [176, 186],
    ]);
  });

  it("shows no preview targets until the needed stats are valid", () => {
    const blank = buildProfilePreview(
      defaultProfileForm("2026-12-20", "Asia/Kolkata"),
      "2026-12-20",
    );
    expect(blank.energy).toBeNull();
    expect(blank.zones).toBeNull();
    expect(blank.age).toBeNull();

    const invalid = buildProfilePreview(
      { ...filled, weightKg: "0", surplusMin: "500", calorieOverride: "0" },
      "2026-12-20",
    );
    expect(invalid.energy).toBeNull();
    expect(invalid.zones).not.toBeNull();

    const futureBirth = buildProfilePreview(
      { ...filled, birthDate: "2027-01-01" },
      "2026-12-20",
    );
    expect(futureBirth.energy).not.toBeNull();
    expect(futureBirth.zones).toBeNull();
  });

  it("reports field errors for invalid values", () => {
    const result = parseProfileForm(
      {
        ...filled,
        birthDate: "2026-02-30",
        weightKg: "abc",
        bodyFatPct: "100",
        planStartDate: "",
        glassMl: "0",
        waterGoal: "10",
        waterMax: "8",
        surplusMin: "500",
        surplusMax: "400",
        calorieOverride: "-5",
        timeZone: "Mars/Olympus",
      },
      "2026-12-20",
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.birthDate).toContain("valid date");
    expect(result.errors.weightKg).toContain("weight");
    expect(result.errors.bodyFatPct).toContain("between 0 and 100");
    expect(result.errors.planStartDate).toContain("plan start");
    expect(result.errors.glassMl).toContain("greater than 0");
    expect(result.errors.waterMax).toContain("at least the goal");
    expect(result.errors.surplusMax).toContain("at least the minimum");
    expect(result.errors.calorieOverride).toContain("greater than 0");
    expect(result.errors.timeZone).toContain("valid IANA timezone");
  });

  it("rejects a future birth date on parse", () => {
    const result = parseProfileForm(
      { ...filled, birthDate: "2027-01-01" },
      "2026-12-20",
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.birthDate).toContain("future");
  });

  it("checks timezone names and browser fallback", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(typeof browserTimeZone()).toBe("string");
    expect(typeof isValidTimeZone === "function").toBe(true);
  });
});
