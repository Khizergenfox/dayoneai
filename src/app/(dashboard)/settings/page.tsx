"use client";

import { useEffect, useState } from "react";
import { useAssistant } from "@/contexts/assistant-context";
import { createClient } from "@/lib/supabase/client";
import {
  saveApiKey,
  getApiKey,
  removeApiKey,
  hasApiKey,
  setUserId,
} from "@/lib/crypto/key-manager";
import { callAI } from "@/lib/ai/client";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import { getUsageStats } from "@/lib/ai/token-tracker";
import { getActualModel, clearActualModel } from "@/lib/ai/actual-model";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { AIProvider } from "@/types/api";
import {
  Eye,
  EyeOff,
  Loader2,
  Check,
  X,
  Trash2,
  Zap,
  Shield,
  DollarSign,
  Sparkles,
  RefreshCw,
  Lock,
  Info,
} from "lucide-react";
import { useSkillFile } from "@/hooks/use-skill-file";

type KeyStatus = "none" | "saved" | "testing" | "valid" | "invalid";

interface ProviderState {
  keyInput: string;
  showKey: boolean;
  status: KeyStatus;
  testMessage: string;
}

export default function SettingsPage() {
  const { skillFile, generating: regenLoading, error: regenError, generate: regenerateSkillFile, canRegenerate } = useSkillFile();
  const [providers, setProviders] = useState<Record<AIProvider, ProviderState>>({
    anthropic: { keyInput: "", showKey: false, status: "none", testMessage: "" },
    openai: { keyInput: "", showKey: false, status: "none", testMessage: "" },
    gemini: { keyInput: "", showKey: false, status: "none", testMessage: "" },
  });
  const [primaryProvider, setPrimaryProvider] = useState<AIProvider>("anthropic");
  const [usage, setUsage] = useState({ today: 0, thisWeek: 0, total: 0 });
  const [ready, setReady] = useState(false);
  const [actualModels, setActualModels] = useState<Record<AIProvider, string | null>>({
    anthropic: null,
    openai: null,
    gemini: null,
  });
  const { setPageContext } = useAssistant();

  // Refresh the cached actual-model record for all providers
  function refreshActualModels() {
    setActualModels({
      anthropic: getActualModel("anthropic"),
      openai: getActualModel("openai"),
      gemini: getActualModel("gemini"),
    });
  }

  useEffect(() => {
    setPageContext({
      page: "settings",
      pageDescription: "Settings",
      promptContext: `User is on the Settings page. Primary provider: ${primaryProvider}.`,
    });
  }, [primaryProvider, setPageContext]);

  useEffect(() => {
    async function init() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);

      // Check which providers have saved keys
      const updated = { ...providers };
      for (const provider of Object.keys(PROVIDERS) as AIProvider[]) {
        if (hasApiKey(provider)) {
          updated[provider] = { ...updated[provider], status: "saved" };
        }
      }
      setProviders(updated);

      // Load primary provider preference
      const saved = localStorage.getItem("dayoneai_primary_provider");
      if (saved && (saved === "anthropic" || saved === "openai" || saved === "gemini")) {
        setPrimaryProvider(saved);
      }

      setUsage(getUsageStats());
      refreshActualModels();
      setReady(true);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateProvider(provider: AIProvider, patch: Partial<ProviderState>) {
    setProviders((prev) => ({
      ...prev,
      [provider]: { ...prev[provider], ...patch },
    }));
  }

  async function handleSaveKey(provider: AIProvider) {
    const { keyInput } = providers[provider];
    if (!keyInput.trim()) return;

    await saveApiKey(provider, keyInput.trim());
    updateProvider(provider, { status: "saved", keyInput: "", testMessage: "Key saved securely." });
    // Auto-set as primary when saving (only one provider active at a time)
    handleSetPrimary(provider);
  }

  async function handleTestKey(provider: AIProvider) {
    updateProvider(provider, { status: "testing", testMessage: "" });

    try {
      const model = getModelForTask(provider, "key_test");
      const result = await callAI({
        provider,
        model,
        messages: [{ role: "user", content: "Respond with the word 'working' and nothing else." }],
        maxTokens: 100,
      });
      if (result.text) {
        updateProvider(provider, { status: "valid", testMessage: "Key works!" });
      } else {
        updateProvider(provider, { status: "valid", testMessage: "Key is valid (empty test response)." });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Test failed";
      // If it's an empty response error, the key itself is likely valid
      if (message.includes("empty response")) {
        updateProvider(provider, { status: "valid", testMessage: "Key accepted. Model returned empty response but connection works." });
      } else {
        updateProvider(provider, { status: "invalid", testMessage: message });
      }
    }

    setUsage(getUsageStats());
    refreshActualModels();
  }

  function handleRemoveKey(provider: AIProvider) {
    removeApiKey(provider);
    clearActualModel(provider);
    updateProvider(provider, { status: "none", keyInput: "", testMessage: "Key removed." });
    refreshActualModels();
  }

  function handleSetPrimary(provider: AIProvider) {
    setPrimaryProvider(provider);
    localStorage.setItem("dayoneai_primary_provider", provider);
  }

  if (!ready) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-5 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Manage your API keys and preferences
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-green-500" />
            <CardTitle className="text-base">Security</CardTitle>
          </div>
          <CardDescription>
            Your keys are encrypted and stored in your browser only. They never
            touch our servers.
          </CardDescription>
        </CardHeader>
      </Card>

      {(() => {
        // Determine which provider is active (has a saved key)
        const activeProvider = (Object.keys(PROVIDERS) as AIProvider[]).find(
          p => providers[p].status === "saved" || providers[p].status === "valid"
        );

        return (
          <>
            {/* Info banner when a provider is active */}
            {activeProvider && (
              <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
                <Info className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <p className="text-sm text-muted-foreground">
                  Currently using <span className="font-medium text-foreground">{PROVIDERS[activeProvider].name}</span>. To switch providers, remove your current API key first.
                </p>
              </div>
            )}

            {(Object.keys(PROVIDERS) as AIProvider[]).map((provider) => {
              const config = PROVIDERS[provider];
              const state = providers[provider];
              const isActive = provider === activeProvider;
              const isLocked = !!activeProvider && !isActive;

              // Collapsed card for locked providers
              if (isLocked) {
                return (
                  <Card key={provider} className="opacity-60">
                    <CardHeader className="py-3">
                      <div className="flex items-center justify-between gap-2 max-sm:flex-col max-sm:items-start">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base">{config.name}</CardTitle>
                        </div>
                        <Badge variant="outline" className="text-xs text-muted-foreground gap-1 shrink-0 max-sm:max-w-full max-sm:whitespace-normal max-sm:text-left">
                          <Lock className="h-3 w-3 shrink-0" /> Remove active key to switch
                        </Badge>
                      </div>
                    </CardHeader>
                  </Card>
                );
              }

              // Full card for active provider or when no provider is active
              return (
                <Card key={provider} className={isActive ? "border-green-500/30" : ""}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{config.name}</CardTitle>
                      <div className="flex items-center gap-2">
                        {isActive && (
                          <Badge className="bg-green-500/10 text-green-500 border-green-500/30 text-xs">
                            Active
                          </Badge>
                        )}
                        {state.status === "saved" || state.status === "valid" ? (
                          <Badge variant="outline" className="border-green-500/50 text-green-500">
                            <Check className="mr-1 h-3 w-3" /> Key saved
                          </Badge>
                        ) : state.status === "invalid" ? (
                          <Badge variant="outline" className="border-red-500/50 text-red-500">
                            <X className="mr-1 h-3 w-3" /> Invalid
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            No key
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Key input */}
                    <div className="space-y-2">
                      <Label>API Key</Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Input
                            type={state.showKey ? "text" : "password"}
                            placeholder={
                              state.status === "saved" || state.status === "valid"
                                ? "Key is saved. Enter new key to replace."
                                : `Paste your ${config.name} API key`
                            }
                            value={state.keyInput}
                            onChange={(e) =>
                              updateProvider(provider, { keyInput: e.target.value })
                            }
                          />
                          <button
                            type="button"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            onClick={() =>
                              updateProvider(provider, { showKey: !state.showKey })
                            }
                          >
                            {state.showKey ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        <Button
                          onClick={() => handleSaveKey(provider)}
                          disabled={!state.keyInput.trim()}
                        >
                          Save Key
                        </Button>
                      </div>
                    </div>

                    {/* Smart model routing info — only show for active provider */}
                    {isActive && (
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Smart Model Routing</Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {(["session_generation", "mentor_chat", "skill_generation", "key_test"] as const).map((task) => {
                            const preferredId = getModelForTask(provider, task);
                            // For non-key_test tasks, the actual model may differ from preferred
                            // (free-tier user fell back to a cheaper model). key_test always uses
                            // the fast tier and never falls back, so show preferred as-is.
                            const fallbackId = task === "key_test" ? null : actualModels[provider];
                            const displayId = fallbackId || preferredId;
                            const displayModel = config.models.find((m) => m.id === displayId);
                            const isFallback = !!fallbackId && fallbackId !== preferredId;
                            const taskLabels: Record<string, string> = {
                              session_generation: "Sessions",
                              mentor_chat: "Mentor",
                              skill_generation: "Skill File",
                              key_test: "Key Test",
                            };
                            return (
                              <div key={task} className="flex items-center justify-between rounded-md bg-muted/50 px-2 py-1">
                                <span className="text-muted-foreground">{taskLabels[task]}</span>
                                <span className="font-medium flex items-center gap-1">
                                  {displayModel?.name || displayId}
                                  {isFallback && (
                                    <span className="text-[10px] text-amber-500" title="Your plan does not include the preferred model — using free tier fallback">
                                      (free tier)
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {actualModels[provider] && (
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Your plan uses a fallback model. Upgrade your {config.name} plan to access the preferred model.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      {isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTestKey(provider)}
                          disabled={state.status === "none" || state.status === "testing"}
                        >
                          {state.status === "testing" ? (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <Zap className="mr-1 h-3 w-3" />
                          )}
                          Test Key
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveKey(provider)}
                        disabled={state.status === "none"}
                      >
                        <Trash2 className="mr-1 h-3 w-3" />
                        Remove Key
                      </Button>
                    </div>

                    {/* Status message */}
                    {state.testMessage && (
                      <p className={`text-sm ${state.status === "valid" || state.status === "saved" ? "text-green-500" : "text-red-500"}`}>
                        {state.testMessage}
                      </p>
                    )}

                    {/* Get key link */}
                    <p className="text-xs text-muted-foreground">
                      {provider === "anthropic" && "Get your key at console.anthropic.com"}
                      {provider === "openai" && "Get your key at platform.openai.com/api-keys"}
                      {provider === "gemini" && "Get your key at aistudio.google.com/apikey"}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </>
        );
      })()}

      <Separator />

      {/* Skill File */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-base">Skill File</CardTitle>
          </div>
          <CardDescription>
            Your AI learning profile. Regenerating rewrites it from scratch based on your current role and goals.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {skillFile ? (
            <p className="text-sm text-muted-foreground">
              v{skillFile.version} · Last updated {new Date(skillFile.updated_at).toLocaleDateString()}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No skill file generated yet. Generate one from your Profile page.</p>
          )}
          {regenError && <p className="text-sm text-destructive">{regenError}</p>}
          {(() => {
            const { allowed, nextDate } = canRegenerate();
            return (
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={regenerateSkillFile}
                  disabled={regenLoading || (!allowed && !!skillFile)}
                >
                  {regenLoading ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-1 h-3 w-3" />
                  )}
                  Regenerate Skill File
                </Button>
                {!allowed && nextDate && (
                  <p className="text-xs text-muted-foreground">Available after {nextDate}</p>
                )}
              </div>
            );
          })()}
        </CardContent>
      </Card>

      <Separator />

      {/* Token Usage */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-base">Estimated Token Usage</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-2xl font-bold">${usage.today.toFixed(4)}</p>
              <p className="text-xs text-muted-foreground">Today</p>
            </div>
            <div>
              <p className="text-2xl font-bold">${usage.thisWeek.toFixed(4)}</p>
              <p className="text-xs text-muted-foreground">This Week</p>
            </div>
            <div>
              <p className="text-2xl font-bold">${usage.total.toFixed(4)}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
