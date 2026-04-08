import { Sidebar } from "@/components/common/sidebar";
import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { AssistantTrigger } from "@/components/assistant/assistant-trigger";
import { FeedbackButton } from "@/components/feedback/feedback-button";
import { SidebarProvider } from "@/contexts/sidebar-context";
import { AssistantProvider } from "@/contexts/assistant-context";
import { DashboardLayoutInner } from "./layout-inner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AssistantProvider>
        <div className="min-h-screen bg-background">
          <Sidebar />
          <AssistantTrigger />
          <FeedbackButton />
          <DashboardLayoutInner>{children}</DashboardLayoutInner>
          <AssistantPanel />
        </div>
      </AssistantProvider>
    </SidebarProvider>
  );
}
