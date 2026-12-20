import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FREE_OPENROUTER_MODELS,
  OpenRouterGuardError,
  assertFreeModelId,
  parseFreeModelList,
  requestOpenRouterJson,
  validateEstimatedNutrients,
  validateParsedIngredients,
} from "./openrouter";

describe("OpenRouter free-only model guard", () => {
  it("accepts model IDs ending in :free", () => {
    for (const model of DEFAULT_FREE_OPENROUTER_MODELS) {
      expect(assertFreeModelId(model)).toBe(model);
    }
    expect(assertFreeModelId("  qwen/qwen3:free  ")).toBe("qwen/qwen3:free");
  });

  it("rejects any paid or non-free model ID", () => {
    expect(() => assertFreeModelId("openai/gpt-4o")).toThrow(OpenRouterGuardError);
    expect(() => assertFreeModelId("anthropic/claude-sonnet-4")).toThrow(OpenRouterGuardError);
    expect(() => assertFreeModelId("z-ai/glm-5.3")).toThrow(OpenRouterGuardError);
    expect(() => assertFreeModelId("")).toThrow(OpenRouterGuardError);
  });

  it("parses and validates comma-separated OPENROUTER_MODELS and rejects lists with paid models", () => {
    expect(parseFreeModelList(undefined)).toEqual([...DEFAULT_FREE_OPENROUTER_MODELS]);
    expect(parseFreeModelList("   ")).toEqual([...DEFAULT_FREE_OPENROUTER_MODELS]);
    expect(parseFreeModelList("a/b:free, c/d:free")).toEqual(["a/b:free", "c/d:free"]);
    expect(() => parseFreeModelList("a/b:free, openai/gpt-4o-mini")).toThrow(
      OpenRouterGuardError,
    );
  });

  it("refuses a paid model ID with zero network calls made", async () => {
    const fetchSpy = vi.fn();

    await expect(
      requestOpenRouterJson({
        apiKey: "test-key",
        models: ["openai/gpt-4o-mini"],
        schemaName: "parse_recipe",
        schema: { type: "object" },
        prompt: "200g chicken breast",
        fetchImpl: fetchSpy as unknown as typeof fetch,
      }),
    ).rejects.toThrow(OpenRouterGuardError);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses mixed list containing a paid model before any network call", async () => {
    const fetchSpy = vi.fn();

    await expect(
      requestOpenRouterJson({
        apiKey: "test-key",
        models: ["z-ai/glm-5.3:free", "anthropic/claude-3.5-sonnet"],
        schemaName: "parse_recipe",
        schema: { type: "object" },
        prompt: "200g chicken breast",
        fetchImpl: fetchSpy as unknown as typeof fetch,
      }),
    ).rejects.toThrow(OpenRouterGuardError);

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("OpenRouter fallback & response validation", () => {
  it("falls back to the next free model on 429 or invalid output", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    ingredients: [
                      { label: "chicken breast", grams: 200 },
                      { label: "olive oil", grams: 10 },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await requestOpenRouterJson({
      apiKey: "test-key",
      models: ["z-ai/glm-5.3:free", "prime-intellect/intellect-4:free"],
      schemaName: "parse_recipe",
      schema: { type: "object" },
      prompt: "200g chicken breast, 10g olive oil",
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.model).toBe("prime-intellect/intellect-4:free");
    expect(validateParsedIngredients(result.data)).toEqual([
      { label: "chicken breast", grams: 200 },
      { label: "olive oil", grams: 10 },
    ]);
  });

  it("validates parsed ingredients and rejects invalid structures", () => {
    expect(() => validateParsedIngredients({ ingredients: [] })).toThrow();
    expect(() =>
      validateParsedIngredients({ ingredients: [{ label: "", grams: 50 }] }),
    ).toThrow();
    expect(() =>
      validateParsedIngredients({ ingredients: [{ label: "oats", grams: -10 }] }),
    ).toThrow();
  });

  it("validates estimated nutrients and keeps unknown values null", () => {
    const valid = validateEstimatedNutrients({
      name: "Paneer",
      per100g: {
        kcal: 265,
        protein: 18,
        carbs: 3.5,
        fat: 20,
        fibre: 0,
        sugar: null,
        satFat: 12,
        sodium: null,
        calcium: 480,
        iron: null,
        potassium: null,
      },
    });
    expect(valid.name).toBe("Paneer");
    expect(valid.per100g.kcal).toBe(265);
    expect(valid.per100g.sugar).toBeNull();
    expect(valid.per100g.potassium).toBeNull();
  });
});
