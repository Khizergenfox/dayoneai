"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export interface PageContext {
  page: string;
  pageDescription: string;
  promptContext: string;
}

interface AssistantContextValue {
  panelOpen: boolean;
  openPanel: (prefill?: string) => void;
  closePanel: () => void;
  togglePanel: () => void;
  pageContext: PageContext | null;
  setPageContext: (ctx: PageContext) => void;
  prefillMessage: string;
  clearPrefill: () => void;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [prefillMessage, setPrefillMessage] = useState("");

  const openPanel = useCallback((prefill?: string) => {
    if (prefill) setPrefillMessage(prefill);
    setPanelOpen(true);
  }, []);

  const closePanel = useCallback(() => setPanelOpen(false), []);
  const togglePanel = useCallback(() => setPanelOpen(prev => !prev), []);
  const clearPrefill = useCallback(() => setPrefillMessage(""), []);

  return (
    <AssistantContext.Provider value={{
      panelOpen, openPanel, closePanel, togglePanel,
      pageContext, setPageContext,
      prefillMessage, clearPrefill,
    }}>
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used within AssistantProvider");
  return ctx;
}
