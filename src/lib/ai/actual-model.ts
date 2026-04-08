/**
 * Tracks which AI model actually succeeded for each provider after fallback.
 * Used by Settings page to show users the real model their plan supports,
 * not just the preferred model from the config.
 */

import type { AIProvider } from "@/types/api";

const STORAGE_PREFIX = "dayoneai_actual_model_";

/**
 * Record which model actually worked for a provider.
 * Call this immediately after a successful AI call.
 *
 * - If preferredModel === actualModel, clears any stale fallback record (the
 *   preferred model worked, no fallback in effect).
 * - If they differ, persists the actual model so the UI can display it.
 *
 * Safe to call from any client-side context. Silently no-ops if localStorage
 * is unavailable.
 */
export function trackActualModel(
  provider: AIProvider,
  preferredModel: string,
  actualModel: string,
): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (actualModel !== preferredModel) {
      localStorage.setItem(STORAGE_PREFIX + provider, actualModel);
    } else {
      localStorage.removeItem(STORAGE_PREFIX + provider);
    }
  } catch {
    // localStorage may be blocked (private browsing, quota exceeded). Ignore.
  }
}

/**
 * Get the actual model that last succeeded for a provider, or null if no
 * fallback is in effect (preferred model is working).
 *
 * Returns null if localStorage is unavailable.
 */
export function getActualModel(provider: AIProvider): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_PREFIX + provider);
  } catch {
    return null;
  }
}

/**
 * Clear the recorded actual model for a provider. Useful when removing the
 * key or resetting state.
 */
export function clearActualModel(provider: AIProvider): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_PREFIX + provider);
  } catch {
    // ignore
  }
}
