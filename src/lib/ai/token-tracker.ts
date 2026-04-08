import { TOKEN_COSTS } from "./providers";
import type { AIProvider, TokenUsage } from "@/types/api";

const STORAGE_KEY = "dayoneai_token_usage";

function getUsageLog(): TokenUsage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TokenUsage[]) : [];
  } catch {
    return [];
  }
}

function saveUsageLog(log: TokenUsage[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
}

export function trackTokenUsage(
  provider: AIProvider,
  model: string,
  inputTokens: number,
  outputTokens: number
): void {
  const costs = TOKEN_COSTS[model] ?? { input: 1, output: 3 };
  const estimatedCostUsd =
    (inputTokens / 1_000_000) * costs.input +
    (outputTokens / 1_000_000) * costs.output;

  const entry: TokenUsage = {
    provider,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
    timestamp: Date.now(),
  };

  const log = getUsageLog();
  log.push(entry);

  // Keep only last 30 days to prevent localStorage bloat
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const cleaned = log.filter(e => e.timestamp > thirtyDaysAgo);
  saveUsageLog(cleaned);
}

export function getUsageStats(): {
  today: number;
  thisWeek: number;
  total: number;
} {
  const log = getUsageLog();
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const weekMs = 7 * dayMs;

  let today = 0;
  let thisWeek = 0;
  let total = 0;

  for (const entry of log) {
    total += entry.estimatedCostUsd;
    if (now - entry.timestamp < dayMs) today += entry.estimatedCostUsd;
    if (now - entry.timestamp < weekMs) thisWeek += entry.estimatedCostUsd;
  }

  return { today, thisWeek, total };
}
