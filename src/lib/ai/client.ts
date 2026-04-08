import { getApiKey } from "@/lib/crypto/key-manager";
import { PROVIDERS, getFallbackModels } from "./providers";
import { trackTokenUsage } from "./token-tracker";
import { isReasoningModel, isModelError } from "./model-router";
import { trackActualModel } from "./actual-model";
import type { AICallOptions, AIResponse } from "@/types/api";

export class AIError extends Error {
  constructor(
    message: string,
    public code: "invalid_key" | "rate_limit" | "network" | "timeout" | "model_error" | "unknown"
  ) {
    super(message);
    this.name = "AIError";
  }
}

/** Critical #4: Fetch with timeout via AbortController */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 60000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    return response;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new AIError(
        "Request timed out. The AI provider took too long to respond. Try again.",
        "timeout"
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch wrapper that retries ONCE on 5xx server errors after a 2s wait.
 *  Helps recover from transient overload blips (Anthropic 529, OpenAI 503,
 *  Gemini 503/500) without immediately downgrading to a weaker fallback model.
 *  4xx errors and successful responses pass through unchanged. */
async function fetchWithRetryOn5xx(
  url: string,
  init: RequestInit,
  timeoutMs = 60000
): Promise<Response> {
  const first = await fetchWithTimeout(url, init, timeoutMs);
  if (first.ok) return first;
  if (first.status >= 500 && first.status < 600) {
    console.warn(`[DayOneAI] ${first.status} from ${url}. Retrying once after 2s...`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return await fetchWithTimeout(url, init, timeoutMs);
  }
  return first;
}

export async function callAI(options: AICallOptions): Promise<AIResponse> {
  const { provider, model, messages, systemPrompt, maxTokens = 2048 } = options;

  const apiKey = await getApiKey(provider);
  if (!apiKey) {
    throw new AIError(
      `No API key found for ${PROVIDERS[provider].name}. Add one in Settings.`,
      "invalid_key"
    );
  }

  // Build fallback chain: requested model first, then remaining models in priority order
  const fallbacks = getFallbackModels(provider, model);
  const modelsToTry = [model, ...fallbacks];
  let lastError: Error | null = null;

  for (const candidateModel of modelsToTry) {
    try {
      let result: AIResponse;
      switch (provider) {
        case "anthropic":
          result = await callAnthropic(apiKey, candidateModel, messages, systemPrompt, maxTokens);
          break;
        case "openai":
          result = await callOpenAI(apiKey, candidateModel, messages, systemPrompt, maxTokens);
          break;
        case "gemini":
          result = await callGemini(apiKey, candidateModel, messages, systemPrompt, maxTokens);
          break;
        default:
          throw new AIError(`Unknown provider: ${provider}`, "unknown");
      }

      // Track which model actually succeeded so Settings can show it
      trackActualModel(provider, model, candidateModel);

      // If we used a fallback model, add a warning
      if (candidateModel !== model) {
        const requestedName = PROVIDERS[provider].models.find(m => m.id === model)?.name || model;
        const usedName = PROVIDERS[provider].models.find(m => m.id === candidateModel)?.name || candidateModel;
        result.modelWarning = `Using ${usedName} instead of ${requestedName}`;
        console.warn(`[DayOneAI] Model fallback: ${model} → ${candidateModel}`);
      }

      return result;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Only retry with next model if this is a model-specific error (404, deprecated)
      // Auth errors, rate limits, and timeouts should NOT trigger fallback
      if (!isModelError(error)) {
        if (error instanceof AIError) throw error;
        throw new AIError(`Network error: ${lastError.message}`, "network");
      }

      console.warn(`[DayOneAI] Model "${candidateModel}" failed, trying next...`, lastError.message);
    }
  }

  // All models exhausted
  throw new AIError(
    `All models failed for ${PROVIDERS[provider].name}. Last error: ${lastError?.message || "Unknown"}`,
    "unknown"
  );
}

async function callAnthropic(
  apiKey: string,
  model: string,
  messages: AICallOptions["messages"],
  systemPrompt: string | undefined,
  maxTokens: number
): Promise<AIResponse> {
  const response = await fetchWithRetryOn5xx("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: messages.map((m) => ({
        role: m.role === "system" ? "user" : m.role,
        content: m.content,
      })),
    }),
  }, 90000); // 90s for session generation

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    if (response.status === 401)
      throw new AIError("Invalid Anthropic API key.", "invalid_key");
    if (response.status === 404)
      throw new AIError(`Model "${model}" not found. It may be deprecated.`, "model_error");
    if (response.status === 429)
      throw new AIError("Rate limit reached. Wait a moment and try again.", "rate_limit");
    if (response.status === 403) {
      // 403 = "authenticated but lacks permission" — typically a model access tier issue
      // (e.g. new accounts can't reach Opus until usage tier rises), not an invalid key.
      // Default to model_error so the fallback chain triggers. Only treat as invalid_key
      // if the message EXPLICITLY says the API key is invalid.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Anthropic 403 for model "${model}":`, errMsg);
      const isExplicitKeyError = errMsg.includes("api key") && (errMsg.includes("invalid") || errMsg.includes("not valid"));
      if (isExplicitKeyError) {
        throw new AIError("Anthropic API key is invalid.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan. Trying a different model...`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx (incl. Anthropic 529 "Overloaded") = provider capacity issue.
      // fetchWithRetryOn5xx already retried this model once with backoff.
      // Treat as model_error so the fallback chain can try a different model.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Anthropic ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded. Trying a different model...`, "model_error");
    }
    throw new AIError(
      (err as { error?: { message?: string } }).error?.message || "Anthropic API error",
      "unknown"
    );
  }

  const data = await response.json() as {
    content: { text: string }[];
    usage: { input_tokens: number; output_tokens: number };
  };

  const result: AIResponse = {
    text: data.content[0].text,
    inputTokens: data.usage.input_tokens,
    outputTokens: data.usage.output_tokens,
    modelUsed: model,
  };

  trackTokenUsage("anthropic", model, result.inputTokens, result.outputTokens);
  return result;
}

async function callOpenAI(
  apiKey: string,
  model: string,
  messages: AICallOptions["messages"],
  systemPrompt: string | undefined,
  maxTokens: number
): Promise<AIResponse> {
  const apiMessages = [];
  if (systemPrompt) {
    apiMessages.push({ role: "system", content: systemPrompt });
  }
  apiMessages.push(
    ...messages.map((m) => ({ role: m.role, content: m.content }))
  );

  const response = await fetchWithRetryOn5xx("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      ...(isReasoningModel(model)
        ? { max_completion_tokens: maxTokens }
        : { max_tokens: maxTokens }),
      messages: apiMessages,
    }),
  }, 90000);

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    if (response.status === 401)
      throw new AIError("Invalid OpenAI API key.", "invalid_key");
    if (response.status === 404)
      throw new AIError(`Model "${model}" not found. It may be deprecated.`, "model_error");
    if (response.status === 429) {
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      if (errMsg.includes("quota") || errMsg.includes("billing") || errMsg.includes("exceeded") || errMsg.includes("insufficient")) {
        throw new AIError("API credits exhausted. Add billing at platform.openai.com or try a different provider.", "model_error");
      }
      throw new AIError("Rate limit reached. Wait a moment and try again.", "rate_limit");
    }
    if (response.status === 403) {
      // 403 = "authenticated but lacks permission" — typically a model access tier issue,
      // not an invalid key. Default to model_error so the fallback chain triggers.
      // Only treat as invalid_key if the message EXPLICITLY says the API key is invalid.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] OpenAI 403 for model "${model}":`, errMsg);
      const isExplicitKeyError = errMsg.includes("api key") && (errMsg.includes("invalid") || errMsg.includes("not valid"));
      if (isExplicitKeyError) {
        throw new AIError("OpenAI API key is invalid.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan. Trying a different model...`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx = provider overload / outage. fetchWithRetryOn5xx already retried
      // this model once with backoff. Treat as model_error so the fallback
      // chain can try a different model.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] OpenAI ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded. Trying a different model...`, "model_error");
    }
    throw new AIError(
      (err as { error?: { message?: string } }).error?.message || "OpenAI API error",
      "unknown"
    );
  }

  const data = await response.json() as {
    choices: { message: { content: string } }[];
    usage: { prompt_tokens: number; completion_tokens: number };
  };

  const result: AIResponse = {
    text: data.choices[0].message.content,
    inputTokens: data.usage.prompt_tokens,
    outputTokens: data.usage.completion_tokens,
    modelUsed: model,
  };

  trackTokenUsage("openai", model, result.inputTokens, result.outputTokens);
  return result;
}

async function callGemini(
  apiKey: string,
  model: string,
  messages: AICallOptions["messages"],
  systemPrompt: string | undefined,
  maxTokens: number
): Promise<AIResponse> {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: { maxOutputTokens: maxTokens },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
    ],
  };

  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const response = await fetchWithRetryOn5xx(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
    },
    90000
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    // #14: Distinguish 400 (bad request) from 403 (quota/permission)
    if (response.status === 400)
      throw new AIError("Invalid Gemini API key or malformed request.", "invalid_key");
    if (response.status === 403) {
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini 403 for model "${model}":`, errMsg);
      // Only treat as invalid_key if the error EXPLICITLY says the API key is bad.
      // Otherwise treat as model_error so the fallback chain can try other models.
      const isExplicitKeyError = errMsg.includes("api key not valid") || errMsg.includes("api_key_invalid") || errMsg.includes("api key is invalid");
      if (isExplicitKeyError) {
        throw new AIError("Gemini API access denied. Check your API key permissions.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan. Trying a different model...`, "model_error");
    }
    if (response.status === 404)
      throw new AIError(`Model "${model}" not found. It may be deprecated or still in preview.`, "model_error");
    if (response.status === 429) {
      // Gemini 429 can mean either: (a) real rate limit, or (b) free-tier user
      // calling a paid model (0 RPM quota). Treat as model_error to trigger
      // fallback — if all models also 429, the user gets "All models failed"
      // which is clearer than "rate limit" when the real issue is plan tier.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini 429 for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" quota exceeded. Trying a different model...`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx = provider overload / outage. fetchWithRetryOn5xx already retried
      // this model once with backoff. Treat as model_error so the fallback
      // chain can try a different model.
      const errMsg = ((err as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded. Trying a different model...`, "model_error");
    }
    throw new AIError(
      (err as { error?: { message?: string } }).error?.message || "Gemini API error",
      "unknown"
    );
  }

  const data = await response.json() as {
    candidates?: { content?: { parts?: { text: string }[] }; finishReason?: string }[];
    usageMetadata?: { promptTokenCount: number; candidatesTokenCount: number; thoughtsTokenCount?: number };
  };

  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.[0]?.text;

  if (!text) {
    // Gemini 2.5 Flash/Pro are "thinking" models — thinking tokens consume maxOutputTokens.
    // If finishReason is MAX_TOKENS and thoughtsTokenCount > 0, the thinking ate all the budget.
    const finishReason = candidate?.finishReason;
    const thoughtTokens = data.usageMetadata?.thoughtsTokenCount ?? 0;

    if (finishReason === "MAX_TOKENS" && thoughtTokens > 0) {
      throw new AIError(
        "The AI model used all its token budget for thinking and couldn't generate a response. Try again — this is usually temporary.",
        "unknown"
      );
    }
    if (finishReason === "SAFETY") {
      throw new AIError(
        "The AI model's safety filter blocked this request. Try rephrasing.",
        "unknown"
      );
    }
    throw new AIError(
      "Gemini returned an empty response. Please try again.",
      "unknown"
    );
  }

  const result: AIResponse = {
    text,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
    modelUsed: model,
  };

  trackTokenUsage("gemini", model, result.inputTokens, result.outputTokens);
  return result;
}

/**
 * Call Gemini with Google Search grounding enabled.
 * Used by the admin Knowledge Base auto-update feature.
 * This is a standalone function — does NOT modify callAI() or callGemini().
 */
export async function callGeminiWithSearch(
  apiKey: string,
  prompt: string,
  maxTokens: number = 4000
): Promise<string> {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { maxOutputTokens: maxTokens },
  };

  const response = await fetchWithTimeout(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
    },
    120000 // 2 minutes — search takes longer
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    if (response.status === 400)
      throw new AIError("Invalid Gemini API key or malformed request.", "invalid_key");
    if (response.status === 403)
      throw new AIError("Gemini API access denied. Check your API key permissions.", "invalid_key");
    if (response.status === 429)
      throw new AIError("Rate limit reached. Wait a moment and try again.", "rate_limit");
    throw new AIError(
      (err as { error?: { message?: string } }).error?.message || "Gemini API error",
      "unknown"
    );
  }

  const data = await response.json() as {
    candidates?: {
      content?: { parts?: { text: string }[] };
      groundingMetadata?: { webSearchQueries?: string[] };
    }[];
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new AIError("Gemini returned an empty response. Please try again.", "unknown");
  }

  // Log whether search was actually used
  const searchQueries = data.candidates?.[0]?.groundingMetadata?.webSearchQueries;
  if (searchQueries && searchQueries.length > 0) {
    console.log("[KnowledgeBase] Gemini searched:", searchQueries);
  } else {
    console.warn("[KnowledgeBase] Gemini did NOT use Google Search — response may be from training data");
  }

  return text;
}
