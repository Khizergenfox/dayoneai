"use client";

import { useAssistant } from "@/contexts/assistant-context";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sparkles, X } from "lucide-react";

export function AssistantTrigger() {
  const { panelOpen, togglePanel } = useAssistant();
  const pathname = usePathname();

  // Hide on the dedicated mentor page (it has its own chat)
  if (pathname === "/mentor") return null;

  return (
    <Button
      onClick={togglePanel}
      size="sm"
      variant={panelOpen ? "secondary" : "default"}
      className={`fixed z-50 gap-1.5 shadow-lg transition-all duration-200
        top-3 right-3 md:top-4
        ${panelOpen ? "md:right-[412px]" : "md:right-4"}`}
      aria-label={panelOpen ? "Close AI assistant" : "Open AI assistant"}
      data-tour="ai-assist"
    >
      {panelOpen ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      <span className="hidden sm:inline">{panelOpen ? "Close" : "AI Assist"}</span>
    </Button>
  );
}
