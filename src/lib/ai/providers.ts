import type { AIProvider, AIProviderConfig } from "@/types/api";

/**
 * Model catalog — ordered best-to-cheapest per provider.
 * The fallback system tries models in this order if the preferred one fails.
 * Updated: April 2026 (from official provider documentation)
 */
export const PROVIDERS: Record<AIProvider, AIProviderConfig> = {
  anthropic: {
    name: "Anthropic (Claude)",
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com",
    models: [
      { id: "claude-opus-4-6", name: "Claude Opus 4.6", tier: "best" },
      { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6", tier: "standard" },
      { id: "claude-haiku-4-5-20251001", name: "Claude Haiku 4.5", tier: "fast" },
    ],
  },
  openai: {
    name: "OpenAI",
    provider: "openai",
    baseUrl: "https://api.openai.com",
    models: [
      { id: "gpt-5.4", name: "GPT-5.4", tier: "best" },
      { id: "gpt-4.1", name: "GPT-4.1", tier: "standard" },
      { id: "o3", name: "o3", tier: "reasoning" },
      { id: "o4-mini", name: "o4-mini", tier: "reasoning" },
      { id: "gpt-5.4-mini", name: "GPT-5.4 Mini", tier: "fast" },
      { id: "gpt-4.1-nano", name: "GPT-4.1 Nano", tier: "fast" },
    ],
  },
  gemini: {
    name: "Google Gemini",
    provider: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com",
    // Gemini fallback chain rationale (April 2026):
    // - 3.1 Pro = paid-only, smartest overall (paid users land here)
    // - 3 Flash = free + paid, BEATS 2.5 Pro on reasoning benchmarks
    //             (AIME 99.7% vs 83%, GPQA 90.4% vs 84%, HLE +12 pts).
    //             Free users land here. It IS a thinking model.
    // - 2.5 Pro = free + paid, but free tier RPM is near-zero in practice.
    //             Kept as legacy fallback only — do NOT promote above 3 Flash.
    // - 2.5 Flash / Lite = last-resort fallbacks if 3.x previews are pulled.
    models: [
      { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro", tier: "best" },
      { id: "gemini-3-flash-preview", name: "Gemini 3 Flash", tier: "standard" },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", tier: "standard" },
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", tier: "fast" },
      { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", tier: "fast" },
    ],
  },
};

export function getDefaultModel(provider: AIProvider): string {
  return PROVIDERS[provider].models[0].id;
}

/**
 * Get fallback models for a provider, starting after the given model.
 * Returns models in priority order (best → cheapest).
 */
export function getFallbackModels(provider: AIProvider, currentModel: string): string[] {
  const models = PROVIDERS[provider].models;
  const currentIndex = models.findIndex(m => m.id === currentModel);
  if (currentIndex === -1) return models.map(m => m.id);
  return models.slice(currentIndex + 1).map(m => m.id);
}

// Cost per 1M tokens (approximate, USD) — updated April 2026
export const TOKEN_COSTS: Record<string, { input: number; output: number }> = {
  // Anthropic
  "claude-opus-4-6":              { input: 5.0,  output: 25.0 },
  "claude-sonnet-4-6":            { input: 3.0,  output: 15.0 },
  "claude-haiku-4-5-20251001":    { input: 1.0,  output: 5.0 },
  // OpenAI
  "gpt-5.4":                      { input: 2.50, output: 15.0 },
  "gpt-4.1":                      { input: 2.0,  output: 8.0 },
  "o3":                           { input: 2.0,  output: 8.0 },
  "o4-mini":                      { input: 1.10, output: 4.40 },
  "gpt-5.4-mini":                 { input: 0.75, output: 4.50 },
  "gpt-4.1-nano":                 { input: 0.10, output: 0.40 },
  // Gemini
  "gemini-3.1-pro-preview":       { input: 2.0,  output: 12.0 },
  "gemini-3-flash-preview":       { input: 0.50, output: 3.0 },
  "gemini-2.5-pro":               { input: 1.25, output: 10.0 },
  "gemini-2.5-flash":             { input: 0.30, output: 2.50 },
  "gemini-2.5-flash-lite":        { input: 0.10, output: 0.40 },
};
