"use client";

import { useState, useEffect } from "react";

const THINKING_MESSAGES = [
  "Thinking about your question...",
  "Reviewing your learning history...",
  "Preparing a personalized answer...",
  "Finding the best way to explain this...",
];

export function ThinkingIndicator() {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMessageIndex(i => (i + 1) % THINKING_MESSAGES.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-3 py-1" role="status" aria-label="AI is thinking">
      <div className="thinking-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <span className="text-sm text-muted-foreground transition-opacity duration-200">
        {THINKING_MESSAGES[messageIndex]}
      </span>
    </div>
  );
}
