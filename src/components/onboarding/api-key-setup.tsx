"use client";

import { useState } from "react";
import {
  saveApiKey,
  removeApiKey,
} from "@/lib/crypto/key-manager";
import { clearActualModel } from "@/lib/ai/actual-model";
import { callAI } from "@/lib/ai/client";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AIProvider } from "@/types/api";
import { Eye, EyeOff, Loader2, Check, X, Zap, Lock } from "lucide-react";

interface ApiKeySetupProps {
  /** Provider whose key has been verified working in this onboarding session,
   *  or null if no verification yet. Lifted to the parent so the Next button
   *  can gate on it and so verification survives back/forward navigation. */
  verifiedProvider: AIProvider | null;
  /** Called with the provider when its key is verified working, or null when
   *  verification is invalidated (provider switch or test failure). */
  onVerified: (provider: AIProvider | null) => void;
}

export function ApiKeySetup({ verifiedProvider, onVerified }: ApiKeySetupProps) {
  // Initialize from props so back/forward navigation preserves state.
  const [selectedProvider, setSelectedProvider] = useState<AIProvider | null>(verifiedProvider);
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "testing" | "valid" | "invalid">(
    verifiedProvider ? "valid" : "idle"
  );
  const [message, setMessage] = useState(
    verifiedProvider ? "Key works! You're all set." : ""
  );

  const isBusy = status === "saving" || status === "testing";

  function handleSelectProvider(newProvider: AIProvider) {
    if (isBusy) return;
    if (newProvider === selectedProvider) return;

    // Defensive: if a key has already been verified, the OTHER provider buttons
    // are locked (see `isLockedByVerified` in the JSX). This guard prevents
    // accidental state wipes if the disabled prop is somehow bypassed.
    if (verifiedProvider !== null && verifiedProvider !== newProvider) return;

    // Clean up any previously-selected provider's key + state so we don't
    // leave orphan keys in localStorage when the user switches mid-onboarding.
    if (selectedProvider !== null) {
      removeApiKey(selectedProvider);
      clearActualModel(selectedProvider);
    }

    setSelectedProvider(newProvider);
    setKeyInput("");
    setStatus("idle");
    setMessage("");
    onVerified(null);
  }

  async function handleSaveAndTest() {
    if (!selectedProvider || !keyInput.trim()) return;
    setStatus("saving");

    await saveApiKey(selectedProvider, keyInput.trim());
    setStatus("testing");
    setMessage("Testing your API key...");

    try {
      await callAI({
        provider: selectedProvider,
        model: getModelForTask(selectedProvider, "key_test"),
        messages: [{ role: "user", content: "Respond with the word working." }],
        maxTokens: 100,
      });
      setStatus("valid");
      setMessage("Key works! You're all set.");
      setKeyInput("");
      onVerified(selectedProvider);
    } catch (error) {
      setStatus("invalid");
      setMessage(error instanceof Error ? error.message : "Key test failed. Check your key and try again.");
      onVerified(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Choose your AI provider</Label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(Object.keys(PROVIDERS) as AIProvider[]).map((provider) => {
            const isSelected = selectedProvider === provider;
            const isVerified = verifiedProvider === provider && status === "valid";
            // Once a provider's key is verified, lock the OTHER provider
            // buttons so an accidental click can't wipe the verification.
            // This mirrors the "Remove active key to switch" pattern used on
            // the Settings page at src/app/(dashboard)/settings/page.tsx.
            const isLockedByVerified =
              verifiedProvider !== null && verifiedProvider !== provider;
            const isDisabled = isBusy || isLockedByVerified;
            return (
              <button
                key={provider}
                type="button"
                disabled={isDisabled}
                onClick={() => handleSelectProvider(provider)}
                aria-label={
                  isLockedByVerified
                    ? `${PROVIDERS[provider].name} (locked — remove the verified key to switch)`
                    : PROVIDERS[provider].name
                }
                className={`relative rounded-lg border p-3 text-center text-sm transition-colors ${
                  isLockedByVerified
                    ? "border-border opacity-50 cursor-not-allowed"
                    : isBusy && !isSelected
                    ? "border-border opacity-40 cursor-not-allowed"
                    : isSelected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/50"
                }`}
              >
                {PROVIDERS[provider].name}
                {isVerified && (
                  <Check className="absolute top-1 right-1 h-3 w-3 text-green-500" />
                )}
                {isLockedByVerified && (
                  <Lock className="absolute top-1 right-1 h-3 w-3 text-muted-foreground" />
                )}
              </button>
            );
          })}
        </div>
        {selectedProvider === null && (
          <p className="text-xs text-muted-foreground">
            Pick a provider above to continue.
          </p>
        )}
        {verifiedProvider !== null && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            Remove the saved key first to switch to a different provider.
          </p>
        )}
      </div>

      {selectedProvider !== null && (
        <>
          <div className="space-y-2">
            <Label>{PROVIDERS[selectedProvider].name} API Key</Label>
            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                placeholder={
                  status === "valid"
                    ? "Key saved. Enter new key to replace."
                    : `Paste your ${PROVIDERS[selectedProvider].name} API key`
                }
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {selectedProvider === "anthropic" && "Get your key at console.anthropic.com"}
                {selectedProvider === "openai" && "Get your key at platform.openai.com/api-keys"}
                {selectedProvider === "gemini" && "Get your key at aistudio.google.com/apikey"}
              </p>
              <button
                type="button"
                onClick={() => window.open("/api-keys-guide", "_blank")}
                className="text-xs text-primary hover:underline shrink-0"
              >
                How to get API keys
              </button>
            </div>
          </div>

          <Button
            onClick={handleSaveAndTest}
            disabled={!keyInput.trim() || isBusy}
            className="w-full"
          >
            {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isBusy ? "Testing..." : "Save & Test Key"}
          </Button>

          {message && (
            <div
              className={`flex items-center gap-2 rounded-lg p-3 text-sm ${
                status === "valid"
                  ? "bg-green-500/10 text-green-500"
                  : status === "invalid"
                  ? "bg-red-500/10 text-red-500"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {status === "valid" ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : status === "invalid" ? (
                <X className="h-4 w-4 shrink-0" />
              ) : (
                <Zap className="h-4 w-4 shrink-0" />
              )}
              {message}
            </div>
          )}
        </>
      )}

      <div className="rounded-lg border border-border/50 bg-muted/30 p-3">
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">How it works:</strong> Your API key is encrypted
          and stored in your browser only. When you learn, your browser talks
          directly to the AI provider — your key never touches our servers.
          Cost is typically pennies per day.
        </p>
      </div>
    </div>
  );
}
