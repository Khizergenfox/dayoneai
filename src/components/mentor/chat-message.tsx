"use client";

import { useState } from "react";
import { MarkdownRenderer } from "@/components/session/markdown-renderer";
import { Badge } from "@/components/ui/badge";
import { Sparkles, User, Copy, Check, RefreshCw, ThumbsUp, ThumbsDown } from "lucide-react";
import { ThinkingIndicator } from "./thinking-indicator";
import { FollowUpPills } from "./follow-up-pills";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  isThinking?: boolean;
  isLastAssistant?: boolean;
  onRegenerate?: () => void;
  onRate?: (rating: 1 | -1) => void;
  onFollowUp?: (text: string) => void;
}

export function ChatMessage({
  role, content, isStreaming, isThinking, isLastAssistant,
  onRegenerate, onRate, onFollowUp,
}: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const [rated, setRated] = useState<1 | -1 | null>(null);

  async function handleCopy() {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleRate(rating: 1 | -1) {
    setRated(rating);
    onRate?.(rating);
  }

  if (role === "user") {
    return (
      <div className="flex justify-end" role="article" aria-label="Your message">
        <div className="flex max-w-[80%] items-start gap-2">
          <div className="rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground max-sm:break-words max-sm:[overflow-wrap:anywhere]">
            {content}
          </div>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    );
  }

  const isComplete = !isStreaming && !isThinking && content;

  return (
    <div className="flex justify-start group" role="article" aria-label="Mentor response" aria-busy={isStreaming || isThinking}>
      <div className="flex max-w-[85%] items-start gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="space-y-1">
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
            DayOneAI Mentor
          </Badge>
          <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 text-sm max-sm:break-words max-sm:[overflow-wrap:anywhere]">
            {/* Thinking state */}
            {isThinking && !content && <ThinkingIndicator />}

            {/* Skeleton */}
            {!isThinking && !content && isStreaming && (
              <div className="space-y-2.5 py-1">
                <div className="skeleton-line" style={{ width: "90%" }} />
                <div className="skeleton-line" style={{ width: "70%" }} />
                <div className="skeleton-line" style={{ width: "80%" }} />
                <div className="skeleton-line" style={{ width: "45%" }} />
              </div>
            )}

            {/* Content with fade-in */}
            {content && (
              <div className="animate-in fade-in duration-150">
                <MarkdownRenderer content={content} />
                {isStreaming && <span className="stream-cursor" />}
              </div>
            )}
          </div>

          {/* Action buttons — completed messages */}
          {isComplete && (
            <div className="flex gap-1 ml-1 opacity-0 group-hover:opacity-100 sm:transition-opacity">
              <button
                onClick={handleCopy}
                className="p-1 rounded hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy response"
                aria-label="Copy response"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              {onRegenerate && (
                <button
                  onClick={onRegenerate}
                  className="p-1 rounded hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors"
                  title="Regenerate"
                  aria-label="Regenerate response"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => handleRate(1)}
                className={`p-1 rounded transition-colors ${rated === 1 ? "text-green-500" : "text-muted-foreground hover:text-foreground hover:bg-muted/80"}`}
                title="Helpful"
                aria-label="Rate as helpful"
                disabled={rated !== null}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleRate(-1)}
                className={`p-1 rounded transition-colors ${rated === -1 ? "text-red-500" : "text-muted-foreground hover:text-foreground hover:bg-muted/80"}`}
                title="Not helpful"
                aria-label="Rate as not helpful"
                disabled={rated !== null}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Follow-up suggestions — only on the last completed assistant message */}
          {isComplete && isLastAssistant && onFollowUp && (
            <FollowUpPills response={content} onSelect={onFollowUp} />
          )}
        </div>
      </div>
    </div>
  );
}
