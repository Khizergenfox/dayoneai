"use client";

import { useEffect, useRef } from "react";
import { useAssistant } from "@/contexts/assistant-context";
import { useAssistantChat } from "@/hooks/use-assistant-chat";
import { ChatMessage } from "@/components/mentor/chat-message";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send, Plus, MessageSquare, Square, RotateCcw } from "lucide-react";

const ERROR_MESSAGES: Record<string, { title: string; hint: string }> = {
  invalid_key: { title: "API key issue", hint: "Check your key in Settings — it may have expired." },
  rate_limit: { title: "Too many requests", hint: "Wait about 60 seconds and try again." },
  model_error: { title: "Model unavailable", hint: "Trying a different model automatically..." },
  timeout: { title: "Request timed out", hint: "The AI took too long. Try a shorter question." },
  network: { title: "Connection lost", hint: "Check your internet and try again." },
};

export function AssistantChatContent() {
  const { pageContext, prefillMessage, clearPrefill } = useAssistant();
  const chat = useAssistantChat({ additionalContext: pageContext?.promptContext });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Handle prefill from "Ask Mentor" buttons
  useEffect(() => {
    if (prefillMessage) {
      chat.setInput(prefillMessage);
      clearPrefill();
      textareaRef.current?.focus();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillMessage]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      chat.handleSend();
    }
  }

  if (chat.loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const errorInfo = chat.errorCode ? (ERROR_MESSAGES[chat.errorCode] || ERROR_MESSAGES.network) : null;

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div ref={chat.scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3" role="log" aria-label="Chat conversation" aria-live="polite">
        {chat.messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-2">
            <MessageSquare className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">
                {chat.allSessionsCount === 0 ? "Your AI Mentor" : `AI Mentor`}
              </p>
              <p className="text-xs text-muted-foreground">
                {pageContext
                  ? `Context: ${pageContext.pageDescription}`
                  : chat.allSessionsCount === 0
                  ? "Ask me anything about AI — no question is too basic."
                  : chat.streak > 1
                  ? `${chat.streak}-day streak! ${chat.allSessionsCount} sessions loaded.`
                  : `${chat.allSessionsCount} sessions loaded. Ask anything.`}
              </p>
            </div>
            <div className="grid gap-1.5 w-full">
              {chat.suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => { chat.setInput(q); textareaRef.current?.focus(); }}
                  className="rounded-lg border border-border px-2.5 py-2 text-left text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          chat.messages.map((msg, i) => {
            const isLast = i === chat.messages.length - 1 && msg.role === "assistant";
            return (
              <ChatMessage
                key={i}
                role={msg.role}
                content={msg.content}
                isStreaming={chat.streaming && isLast}
                isThinking={chat.thinking && isLast}
                isLastAssistant={isLast && !chat.streaming}
                onFollowUp={(text) => { chat.setInput(text); }}
              />
            );
          })
        )}
      </div>

      {/* Error with friendly message + retry */}
      {chat.error && (
        <div className="mx-3 mb-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-center">
          <p className="text-sm font-medium">{errorInfo?.title || "Something went wrong"}</p>
          <p className="text-xs text-muted-foreground mt-1">{errorInfo?.hint || chat.error}</p>
          <Button size="sm" variant="outline" onClick={chat.handleRetry} className="mt-2 gap-1">
            <RotateCcw className="h-3 w-3" /> Try Again
          </Button>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 px-3 py-2 border-t border-border">
        <Button variant="ghost" size="sm" onClick={chat.handleNewConversation} className="shrink-0 h-9 w-9 p-0" aria-label="New conversation">
          <Plus className="h-4 w-4" />
        </Button>
        <Textarea
          ref={textareaRef}
          placeholder="Ask anything..."
          value={chat.input}
          onChange={(e) => chat.setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          className="min-h-[36px] max-h-[80px] resize-none text-sm"
          rows={1}
          aria-label="Message input"
        />
        {chat.streaming ? (
          <Button onClick={chat.handleStop} variant="outline" className="shrink-0 h-9 w-9 p-0" aria-label="Stop generation">
            <Square className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button onClick={chat.handleSend} disabled={!chat.input.trim()} className="shrink-0 h-9 w-9 p-0" aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
