import {
  NUTRIENT_KEYS,
  unknownNutrients,
  type Nutrients,
} from "./nutrients";

export const DEFAULT_FREE_OPENROUTER_MODELS = [
  "z-ai/glm-5.3:free",
  "prime-intellect/intellect-4:free",
  "nvidia/nemotron-3.5-super-vl:free",
] as const;

export type OpenRouterErrorCode =
  | "paid_model_refused"
  | "missing_api_key"
  | "rate_limit"
  | "unavailable"
  | "invalid_response";

export class OpenRouterGuardError extends Error {
  readonly code: OpenRouterErrorCode;

  constructor(code: OpenRouterErrorCode, message: string) {
    super(message);
    this.name = "OpenRouterGuardError";
    this.code = code;
  }
}

/**
 * Hard billing guard: rejects any OpenRouter model ID that does not end in `:free`.
 * Must be called before any network request.
 */
export function assertFreeModelId(modelId: string): string {
  const trimmed = modelId.trim();
  if (!trimmed || !trimmed.endsWith(":free")) {
    throw new OpenRouterGuardError(
      "paid_model_refused",
      `Refused non-free OpenRouter model "${trimmed || "(empty)"}". Only models ending in :free are allowed.`,
    );
  }
  return trimmed;
}

/**
 * Parses `OPENROUTER_MODELS` (comma-separated) or falls back to the default free list.
 * Rejects the entire list if any entry does not end in `:free`.
 */
export function parseFreeModelList(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_FREE_OPENROUTER_MODELS];
  }
  const entries = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (entries.length === 0) {
    return [...DEFAULT_FREE_OPENROUTER_MODELS];
  }

  return entries.map((entry) => assertFreeModelId(entry));
}

export const PARSE_RECIPE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ingredients"],
  properties: {
    ingredients: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "grams"],
        properties: {
          label: { type: "string" },
          grams: { type: "number" },
        },
      },
    },
  },
} as const;

export const ESTIMATE_NUTRIENTS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "per100g"],
  properties: {
    name: { type: "string" },
    per100g: {
      type: "object",
      additionalProperties: false,
      required: [...NUTRIENT_KEYS],
      properties: {
        kcal: { type: ["number", "null"] },
        protein: { type: ["number", "null"] },
        carbs: { type: ["number", "null"] },
        fat: { type: ["number", "null"] },
        fibre: { type: ["number", "null"] },
        sugar: { type: ["number", "null"] },
        satFat: { type: ["number", "null"] },
        sodium: { type: ["number", "null"] },
        calcium: { type: ["number", "null"] },
        iron: { type: ["number", "null"] },
        potassium: { type: ["number", "null"] },
      },
    },
  },
} as const;

export type ParsedRecipeIngredient = {
  label: string;
  grams: number;
};

export function validateParsedIngredients(
  payload: unknown,
): ParsedRecipeIngredient[] {
  if (!payload || typeof payload !== "object") {
    throw new OpenRouterGuardError(
      "invalid_response",
      "AI returned an invalid ingredient list.",
    );
  }
  const list = (payload as { ingredients?: unknown }).ingredients;
  if (!Array.isArray(list) || list.length === 0) {
    throw new OpenRouterGuardError(
      "invalid_response",
      "No ingredients were detected in that recipe text.",
    );
  }
  const parsed: ParsedRecipeIngredient[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") {
      throw new OpenRouterGuardError(
        "invalid_response",
        "AI returned a malformed ingredient entry.",
      );
    }
    const label = (item as { label?: unknown }).label;
    const grams = (item as { grams?: unknown }).grams;
    if (typeof label !== "string" || !label.trim()) {
      throw new OpenRouterGuardError(
        "invalid_response",
        "AI returned an ingredient without a name.",
      );
    }
    if (typeof grams !== "number" || !Number.isFinite(grams) || grams <= 0) {
      throw new OpenRouterGuardError(
        "invalid_response",
        `AI returned an invalid gram amount for "${label.trim()}".`,
      );
    }
    parsed.push({
      label: label.trim(),
      grams: Math.round(grams * 10) / 10,
    });
  }
  return parsed;
}

export function validateEstimatedNutrients(payload: unknown): {
  name: string;
  per100g: Nutrients;
} {
  if (!payload || typeof payload !== "object") {
    throw new OpenRouterGuardError(
      "invalid_response",
      "AI returned invalid nutrient data.",
    );
  }
  const rawName = (payload as { name?: unknown }).name;
  const rawPer100g = (payload as { per100g?: unknown }).per100g;
  if (
    typeof rawName !== "string" ||
    !rawName.trim() ||
    !rawPer100g ||
    typeof rawPer100g !== "object"
  ) {
    throw new OpenRouterGuardError(
      "invalid_response",
      "AI nutrient estimate is missing food name or per-100g values.",
    );
  }

  const per100g = unknownNutrients();
  const source = rawPer100g as Record<string, unknown>;
  for (const key of NUTRIENT_KEYS) {
    const value = source[key];
    if (value === null || value === undefined) {
      per100g[key] = null;
      continue;
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new OpenRouterGuardError(
        "invalid_response",
        `AI returned an invalid value for ${key}.`,
      );
    }
    per100g[key] = value;
  }

  return {
    name: rawName.trim(),
    per100g,
  };
}

function extractMessageJson(data: unknown): unknown {
  if (!data || typeof data !== "object") {
    throw new Error("Missing OpenRouter response payload");
  }
  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error("OpenRouter returned no choices");
  }
  const content = (choices[0] as { message?: { content?: unknown } })?.message
    ?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OpenRouter returned empty content");
  }
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(trimmed);
}

export async function requestOpenRouterJson(options: {
  apiKey: string | undefined;
  models: readonly string[];
  schemaName: string;
  schema: Record<string, unknown>;
  prompt: string;
  systemPrompt?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ model: string; data: unknown }> {
  // Validate every model ID BEFORE any key check or network call.
  const validatedModels = options.models.map((model) =>
    assertFreeModelId(model),
  );
  if (validatedModels.length === 0) {
    throw new OpenRouterGuardError(
      "paid_model_refused",
      "At least one :free OpenRouter model must be configured.",
    );
  }

  const apiKey = options.apiKey?.trim();
  if (!apiKey) {
    throw new OpenRouterGuardError(
      "missing_api_key",
      "AI assistant is unavailable (no OpenRouter key configured). Enter ingredients manually.",
    );
  }

  const fetchFn = options.fetchImpl ?? fetch;
  let sawRateLimit = false;
  let lastReason = "All free AI models failed to reply.";

  for (const model of validatedModels) {
    try {
      const response = await fetchFn(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "X-Title": "Pulsr",
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            messages: [
              ...(options.systemPrompt
                ? [{ role: "system", content: options.systemPrompt }]
                : []),
              { role: "user", content: options.prompt },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: options.schemaName,
                strict: true,
                schema: options.schema,
              },
            },
          }),
        },
      );

      if (response.status === 429) {
        sawRateLimit = true;
        lastReason =
          "Free AI limit reached (20 requests/min or 50/day). Enter ingredients manually.";
        continue;
      }

      if (!response.ok) {
        lastReason = `OpenRouter returned status ${response.status}.`;
        continue;
      }

      const raw = (await response.json()) as unknown;
      const parsed = extractMessageJson(raw);
      return { model, data: parsed };
    } catch (error) {
      lastReason =
        error instanceof Error ? error.message : "OpenRouter request failed.";
    }
  }

  throw new OpenRouterGuardError(
    sawRateLimit ? "rate_limit" : "unavailable",
    sawRateLimit
      ? "Free AI rate limit reached (20 requests/min or 50/day). Enter ingredients manually."
      : `AI is unavailable right now (${lastReason}). Enter ingredients manually.`,
  );
}
