"use client";

import { useAssistant } from "@/contexts/assistant-context";
import { MessageSquare } from "lucide-react";

interface AskMentorButtonProps {
  context: string;
  label?: string;
  variant?: "inline" | "card";
}

export function AskMentorButton({ context, label = "Ask AI", variant = "inline" }: AskMentorButtonProps) {
  const { openPanel } = useAssistant();

  function handleClick() {
    openPanel(context);
  }

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-primary hover:bg-primary/10 transition-colors"
      >
        <MessageSquare className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
    >
      <MessageSquare className="h-3 w-3" />
      {label}
    </button>
  );
}
