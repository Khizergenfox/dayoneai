import { getApiKey } from "@/lib/crypto/key-manager";
import { PROVIDERS, getFallbackModels } from "./providers";
import { trackTokenUsage } from "./token-tracker";
import { isReasoningModel, isModelError } from "./model-router";
import { trackActualModel } from "./actual-model";
import { AIError } from "./client";
import type { AIProvider, AIMessage } from "@/types/api";

interface StreamOptions {
  provider: AIProvider;
  model: string;
  messages: AIMessage[];
  systemPrompt?: string;
  maxTokens?: number;
  signal?: AbortSignal;
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

export async function streamAI(options: StreamOptions): Promise<void> {
  const { provider, model, messages, systemPrompt, maxTokens = 2048, signal, onToken, onDone, onError } = options;

  const apiKey = await getApiKey(provider);
  if (!apiKey) {
    onError(new AIError(`No API key for ${PROVIDERS[provider].name}.`, "invalid_key"));
    return;
  }

  // Build fallback chain
  const fallbacks = getFallbackModels(provider, model);
  const modelsToTry = [model, ...fallbacks];

  for (const candidateModel of modelsToTry) {
    try {
      switch (provider) {
        case "anthropic":
          await streamAnthropic(apiKey, candidateModel, messages, systemPrompt, maxTokens, onToken, onDone, signal);
          trackActualModel(provider, model, candidateModel);
          return;
        case "openai":
          await streamOpenAI(apiKey, candidateModel, messages, systemPrompt, maxTokens, onToken, onDone, signal);
          trackActualModel(provider, model, candidateModel);
          return;
        case "gemini":
          await streamGeminiFallback(apiKey, candidateModel, messages, systemPrompt, maxTokens, onToken, onDone, signal);
          trackActualModel(provider, model, candidateModel);
          return;
      }
    } catch (error) {
      // Abort (user clicked Stop) — exit silently
      if (error instanceof DOMException && error.name === "AbortError") {
        onDone();
        return;
      }
      if (isModelError(error)) {
        console.warn(`[DayOneAI] Stream model "${candidateModel}" failed, trying next...`);
        continue;
      }
      // Non-model error — propagate immediately
      if (error instanceof AIError) {
        onError(error);
      } else {
        onError(new AIError("Network error.", "network"));
      }
      return;
    }
  }

  onError(new AIError(`All models failed for ${PROVIDERS[provider].name}.`, "unknown"));
}

async function streamAnthropic(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  systemPrompt: string | undefined,
  maxTokens: number,
  onToken: (token: string) => void,
  onDone: () => void,
  signal?: AbortSignal
) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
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
      stream: true,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: messages.map((m) => ({
        role: m.role === "system" ? "user" : m.role,
        content: m.content,
      })),
    }),
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) throw new AIError("Invalid Anthropic API key.", "invalid_key");
    if (response.status === 404) throw new AIError(`Model "${model}" not found.`, "model_error");
    if (response.status === 429) throw new AIError("Rate limit reached.", "rate_limit");
    if (response.status === 403) {
      // 403 = model access tier issue (e.g. Opus locked behind higher usage tier),
      // not invalid key. Trigger fallback chain unless message explicitly says key invalid.
      const errBody = await response.json().catch(() => ({}));
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Anthropic stream 403 for model "${model}":`, errMsg);
      const isExplicitKeyError = errMsg.includes("api key") && (errMsg.includes("invalid") || errMsg.includes("not valid"));
      if (isExplicitKeyError) {
        throw new AIError("Anthropic API key is invalid.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan.`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx (incl. Anthropic 529 "Overloaded") = provider capacity issue.
      // Treat as model_error so the fallback chain can try a different model.
      const errBody = await response.json().catch(() => ({}));
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Anthropic stream ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded.`, "model_error");
    }
    throw new AIError("Anthropic API error.", "unknown");
  }

  const reader = response.body?.getReader();
  if (!reader) { onDone(); return; }

  const decoder = new TextDecoder();
  let inputTokens = 0;
  let outputTokens = 0;
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") continue;

      try {
        const event = JSON.parse(data);
        if (event.type === "content_block_delta" && event.delta?.text) {
          onToken(event.delta.text);
        }
        if (event.type === "message_delta" && event.usage) {
          outputTokens = event.usage.output_tokens;
        }
        if (event.type === "message_start" && event.message?.usage) {
          inputTokens = event.message.usage.input_tokens;
        }
      } catch {
        // skip unparseable lines
      }
    }
  }

  trackTokenUsage("anthropic", model, inputTokens, outputTokens);
  onDone();
}

async function streamOpenAI(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  systemPrompt: string | undefined,
  maxTokens: number,
  onToken: (token: string) => void,
  onDone: () => void,
  signal?: AbortSignal
) {
  const apiMessages = [];
  if (systemPrompt) apiMessages.push({ role: "system", content: systemPrompt });
  apiMessages.push(...messages.map((m) => ({ role: m.role, content: m.content })));

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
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
      stream: true,
      messages: apiMessages,
    }),
    signal,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    if (response.status === 401) throw new AIError("Invalid OpenAI API key.", "invalid_key");
    if (response.status === 404) throw new AIError(`Model "${model}" not found.`, "model_error");
    if (response.status === 429) {
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      if (errMsg.includes("quota") || errMsg.includes("billing") || errMsg.includes("exceeded")) {
        throw new AIError("API credits exhausted.", "model_error");
      }
      throw new AIError("Rate limit reached.", "rate_limit");
    }
    if (response.status === 403) {
      // 403 = model access tier issue, not invalid key. Trigger fallback chain
      // unless the message explicitly says the API key is invalid.
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] OpenAI stream 403 for model "${model}":`, errMsg);
      const isExplicitKeyError = errMsg.includes("api key") && (errMsg.includes("invalid") || errMsg.includes("not valid"));
      if (isExplicitKeyError) {
        throw new AIError("OpenAI API key is invalid.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan.`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx = provider overload / outage. Treat as model_error so the
      // fallback chain can try a different model.
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] OpenAI stream ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded.`, "model_error");
    }
    throw new AIError("OpenAI API error.", "unknown");
  }

  const reader = response.body?.getReader();
  if (!reader) { onDone(); return; }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") continue;

      try {
        const event = JSON.parse(data);
        const content = event.choices?.[0]?.delta?.content;
        if (content) onToken(content);
      } catch {
        // skip
      }
    }
  }

  trackTokenUsage("openai", model, 0, 0);
  onDone();
}

async function streamGeminiFallback(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  systemPrompt: string | undefined,
  maxTokens: number,
  onToken: (token: string) => void,
  onDone: () => void,
  signal?: AbortSignal
) {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: { maxOutputTokens: maxTokens },
  };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal,
    }
  );

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    if (response.status === 400)
      throw new AIError("Invalid Gemini API key or malformed request.", "invalid_key");
    if (response.status === 403) {
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini stream 403 for model "${model}":`, errMsg);
      // Only treat as invalid_key if the error EXPLICITLY says the API key is bad.
      // Otherwise treat as model_error so the fallback chain can try other models.
      const isExplicitKeyError = errMsg.includes("api key not valid") || errMsg.includes("api_key_invalid") || errMsg.includes("api key is invalid");
      if (isExplicitKeyError) {
        throw new AIError("Gemini API access denied.", "invalid_key");
      }
      throw new AIError(`Model "${model}" not available on your plan.`, "model_error");
    }
    if (response.status === 404)
      throw new AIError(`Model "${model}" not found.`, "model_error");
    if (response.status === 429) {
      // Treat 429 as model_error so fallback chain triggers — free-tier users
      // calling paid models get 429 (0 quota), not 403
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini stream 429 for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" quota exceeded.`, "model_error");
    }
    if (response.status >= 500 && response.status < 600) {
      // 5xx = provider overload / outage. Treat as model_error so the
      // fallback chain can try a different model.
      const errMsg = ((errBody as { error?: { message?: string } }).error?.message || "").toLowerCase();
      console.warn(`[DayOneAI] Gemini stream ${response.status} for model "${model}":`, errMsg);
      throw new AIError(`Model "${model}" is temporarily overloaded.`, "model_error");
    }
    throw new AIError("Gemini API error.", "unknown");
  }

  const data = await response.json() as {
    candidates?: { content?: { parts?: { text: string }[] }; finishReason?: string }[];
    usageMetadata?: { promptTokenCount: number; candidatesTokenCount: number; thoughtsTokenCount?: number };
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    const thoughtTokens = data.usageMetadata?.thoughtsTokenCount ?? 0;
    if (thoughtTokens > 0) {
      throw new AIError("The AI used all its budget for thinking. Try again.", "unknown");
    }
    throw new AIError("Gemini returned an empty response.", "unknown");
  }

  // Simulate streaming by emitting chunks
  const words = text.split(" ");
  for (let i = 0; i < words.length; i++) {
    onToken((i > 0 ? " " : "") + words[i]);
    await new Promise((r) => setTimeout(r, 15));
  }

  trackTokenUsage(
    "gemini",
    model,
    data.usageMetadata?.promptTokenCount ?? 0,
    data.usageMetadata?.candidatesTokenCount ?? 0
  );
  onDone();
}
