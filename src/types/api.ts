export type AIProvider = "anthropic" | "openai" | "gemini";

export type AIModelTier = "fast" | "standard" | "reasoning" | "best";

export type AITaskType =
  | "key_test"
  | "session_generation"
  | "skill_generation"
  | "skill_update"
  | "mentor_chat";

export interface AIModel {
  id: string;
  name: string;
  tier: AIModelTier;
}

export interface AIProviderConfig {
  name: string;
  provider: AIProvider;
  baseUrl: string;
  models: AIModel[];
}

export interface AICallOptions {
  provider: AIProvider;
  model: string;
  messages: AIMessage[];
  systemPrompt?: string;
  maxTokens?: number;
}

export interface AIMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AIResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  modelUsed: string;
  modelWarning?: string;
}

export interface TokenUsage {
  provider: AIProvider;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  timestamp: number;
}
