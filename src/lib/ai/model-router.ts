import { PROVIDERS } from "./providers";
import type { AIProvider, AITaskType, AIModelTier } from "@/types/api";

/**
 * Maps each task type to its ideal model tier.
 * "best" = smartest model — used for all core learning content.
 * "fast" = cheap/quick — used only for API key tests.
 */
const TASK_TIER_MAP: Record<AITaskType, { ideal: AIModelTier; fallbacks: AIModelTier[] }> = {
  session_generation: { ideal: "best",     fallbacks: ["standard", "reasoning", "fast"] },
  skill_generation:   { ideal: "best",     fallbacks: ["standard", "reasoning", "fast"] },
  skill_update:       { ideal: "best",     fallbacks: ["standard", "fast"] },
  mentor_chat:        { ideal: "best",     fallbacks: ["standard", "fast"] },
  key_test:           { ideal: "fast",     fallbacks: ["standard", "best"] },
};

/**
 * Select the best model for a given task and provider.
 */
export function getModelForTask(provider: AIProvider, task: AITaskType): string {
  const models = PROVIDERS[provider].models;
  const { ideal, fallbacks } = TASK_TIER_MAP[task];

  const idealModel = models.find((m) => m.tier === ideal);
  if (idealModel) return idealModel.id;

  for (const tier of fallbacks) {
    const fallback = models.find((m) => m.tier === tier);
    if (fallback) return fallback.id;
  }

  if (!models.length) {
    throw new Error(`No models configured for provider "${provider}".`);
  }
  return models[0].id;
}

/**
 * Check if a model is an OpenAI reasoning model (o-series).
 * These use max_completion_tokens instead of max_tokens.
 */
export function isReasoningModel(model: string): boolean {
  return model.startsWith("o3") || model.startsWith("o1") || model.startsWith("o4");
}

/**
 * Check if an error is a model-specific error (404, deprecated, not found).
 * These are safe to retry with a different model.
 * Auth errors and rate limits should NOT trigger fallback.
 */
export function isModelError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  // Auth and rate limit errors — don't retry with different model
  if (err.code === "invalid_key" || err.code === "rate_limit" || err.code === "timeout") return false;
  // Explicit model error
  if (err.code === "model_error") return true;
  // Check message for model-related patterns
  const msg = (err.message || "").toLowerCase();
  return msg.includes("not found") || msg.includes("deprecated") || msg.includes("does not exist") || msg.includes("decommissioned");
}
