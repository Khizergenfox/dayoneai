"use client";

import { useEffect } from "react";
import { useSidebar } from "@/contexts/sidebar-context";
import { useAssistant } from "@/contexts/assistant-context";

export function DashboardLayoutInner({ children }: { children: React.ReactNode }) {
  const { collapsed, collapse } = useSidebar();
  const { panelOpen } = useAssistant();

  // Auto-collapse sidebar on narrow screens when panel opens
  useEffect(() => {
    if (panelOpen && typeof window !== "undefined" && window.innerWidth < 1024) {
      collapse();
    }
  }, [panelOpen, collapse]);

  return (
    <main
      className={`app-pb-nav transition-[padding] duration-250 ease-in-out
        ${collapsed ? "md:pl-16" : "md:pl-56"}
        ${panelOpen ? "md:pr-[400px]" : ""}`}
    >
      {children}
    </main>
  );
}
