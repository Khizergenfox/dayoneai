"use client";

import { useEffect } from "react";
import { useAssistant } from "@/contexts/assistant-context";
import { AssistantChatContent } from "./assistant-chat";
import { Button } from "@/components/ui/button";
import { X, Sparkles } from "lucide-react";

export function AssistantPanel() {
  const { panelOpen, closePanel, pageContext } = useAssistant();

  // Close on Escape key
  useEffect(() => {
    if (!panelOpen) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") closePanel();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [panelOpen, closePanel]);

  return (
    <>
      {/* Desktop: Right panel — only rendered when open */}
      {panelOpen && (
      <aside
        className="hidden md:flex md:flex-col fixed top-0 right-0 h-full w-[400px] border-l border-border bg-card z-40 animate-in slide-in-from-right duration-300"
      >
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <span className="font-semibold text-sm">AI Assistant</span>
            {pageContext && (
              <span className="text-[11px] text-muted-foreground truncate">
                · {pageContext.pageDescription}
              </span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={closePanel} className="h-7 w-7 p-0 shrink-0">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-hidden">
          <AssistantChatContent />
        </div>
      </aside>
      )}

      {/* Mobile: Bottom sheet */}
      {panelOpen && (
        <div className="md:hidden fixed inset-0 z-[70]">
          <div className="absolute inset-0 bg-black/40" onClick={closePanel} />
          <div className="absolute bottom-0 left-0 right-0 h-[85dvh] max-h-[85dvh] bg-card rounded-t-2xl border-t border-border animate-in slide-in-from-bottom duration-300 flex flex-col">
            <div className="flex justify-center py-1.5">
              <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>
            <div className="flex items-center justify-between px-4 pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="font-semibold text-sm">AI Assistant</span>
              </div>
              <Button variant="ghost" size="sm" onClick={closePanel} className="h-8 w-8 p-0">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-hidden">
              <AssistantChatContent />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
