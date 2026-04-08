"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "./logout-button";
import { useSidebar } from "@/contexts/sidebar-context";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  MessageSquare,
  User,
  Settings,
  Flame,
  Target,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Zap,
  MoreHorizontal,
  X,
  LogOut,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tourId: "nav-dashboard" },
  { href: "/mentor", label: "AI Mentor", icon: MessageSquare, tourId: "nav-mentor" },
  { href: "/profile", label: "My Profile", icon: User, tourId: "nav-profile" },
  { href: "/settings", label: "Settings", icon: Settings, tourId: "nav-settings" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();
  const [displayName, setDisplayName] = useState("");
  const [score, setScore] = useState(10);
  const [xp, setXP] = useState(0);
  const [streak, setStreak] = useState(0);
  const [todayCompleted, setTodayCompleted] = useState<boolean | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  async function handleResetAccount() {
    if (!confirm("Reset your account? This deletes ALL your data (sessions, skill file, progress) and sends you back to onboarding. This cannot be undone.")) return;
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const uid = user.id;
    const deleteResults = await Promise.all([
      supabase.from("daily_sessions").delete().eq("user_id", uid),
      supabase.from("skill_files").delete().eq("user_id", uid),
      supabase.from("mentor_conversations").delete().eq("user_id", uid),
    ]);
    const deleteErrors = deleteResults.filter(r => r.error);
    if (deleteErrors.length > 0) {
      console.error("[Reset] Some deletes failed:", deleteErrors.map(r => r.error?.message));
    }
    await supabase.from("profiles").update({
      onboarding_completed: false,
      role: null,
      role_specialization: null,
      experience_level: null,
      industry: null,
      concerns: [],
      goals: [],
      ai_knowledge_level: null,
      tools_used: [],
      biggest_challenge: null,
      learning_style: null,
    }).eq("id", uid);
    await supabase.from("progress").update({
      ai_readiness_score: 10,
      total_xp: 0,
      score_history: [],
      current_streak: 0,
      longest_streak: 0,
      last_activity_date: null,
      total_sessions_completed: 0,
      current_phase: "foundations",
      current_day: 0,
    }).eq("user_id", uid);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("dayoneai")) keysToRemove.push(key);
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
    window.location.href = "/onboarding";
  }

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split("T")[0];

      const [profileRes, progressRes, sessionRes] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", user.id).single(),
        supabase.from("progress").select("ai_readiness_score, total_xp, current_streak").eq("user_id", user.id).single(),
        supabase.from("daily_sessions").select("completed").eq("user_id", user.id).eq("session_date", today).limit(1),
      ]);

      if (profileRes.data) {
        setDisplayName(profileRes.data.display_name || "User");
      }
      if (progressRes.data) {
        setScore(progressRes.data.ai_readiness_score);
        setXP(progressRes.data.total_xp ?? 0);
        setStreak(progressRes.data.current_streak);
      }
      setTodayCompleted(sessionRes.data?.[0]?.completed ?? false);
    }
    load();

    // Re-fetch when a session completes (custom event from use-daily-session)
    const handleRefresh = () => load();
    window.addEventListener("dayoneai:session-complete", handleRefresh);
    return () => window.removeEventListener("dayoneai:session-complete", handleRefresh);
  }, [pathname]);

  return (
    <>
      {/* Desktop Sidebar — collapsible */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card
          transition-[width] duration-250 ease-in-out
          ${collapsed ? "md:w-16" : "md:w-56"}`}
      >
        {/* Header */}
        <div className={`flex items-center gap-2 px-4 py-4 border-b border-border ${collapsed ? "justify-center" : ""}`}>
          <Sparkles className="h-5 w-5 text-primary shrink-0" />
          {!collapsed && <span className="font-bold text-lg">DayOneAI</span>}
        </div>

        {/* User info */}
        {!collapsed && (
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-medium truncate">{displayName}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="outline" className="gap-1 text-xs">
                <Target className="h-2.5 w-2.5" /> {score}
              </Badge>
              <Badge variant="outline" className="gap-1 text-xs text-amber-500 border-amber-500/30">
                <Zap className="h-2.5 w-2.5" /> {xp}
              </Badge>
              <Badge variant="outline" className="gap-1 text-xs">
                <Flame className="h-2.5 w-2.5 text-orange-500" /> {streak}
              </Badge>
            </div>
          </div>
        )}

        {/* Collapsed: compact score */}
        {collapsed && (
          <div className="flex flex-col items-center gap-1 py-3 border-b border-border">
            <span className="text-xs font-bold">{score}</span>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            const isDashboard = item.href === "/dashboard";
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                data-tour={item.tourId}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors
                  ${collapsed ? "justify-center px-2" : ""}
                  ${isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && (
                  <>
                    <span className="flex-1">{item.label}</span>
                    {isDashboard && todayCompleted === true && (
                      <span className="h-2 w-2 rounded-full bg-green-500 shrink-0" />
                    )}
                    {isDashboard && todayCompleted === false && (
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/30 shrink-0" />
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {/* TODO: REMOVE BEFORE PRODUCTION — Reset button for testing */}
        <div className="px-2 pb-1">
          <button
            type="button"
            title={collapsed ? "Reset Account" : undefined}
            onClick={handleResetAccount}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-colors ${collapsed ? "justify-center px-2" : ""}`}
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Reset Account</span>}
          </button>
        </div>

        {/* Collapse toggle + Logout */}
        <div className="border-t border-border">
          <button
            type="button"
            onClick={toggle}
            className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 mx-auto" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
          {!collapsed && (
            <div className="px-3 pb-3">
              <LogoutButton variant="ghost" />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Tabs */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-border bg-card safe-area-pb md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[48px] px-3 py-2 text-[11px] transition-colors ${
                isActive ? "text-primary font-medium" : "text-muted-foreground"
              }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="truncate max-w-[60px]">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[48px] px-3 py-2 text-[11px] transition-colors ${
            moreOpen ? "text-primary font-medium" : "text-muted-foreground"
          }`}
          aria-label="Open more menu"
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-[75] md:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card safe-area-pb shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-sm font-medium">{displayName || "Menu"}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Target className="h-2.5 w-2.5" /> {score}
                  </Badge>
                  <Badge variant="outline" className="gap-1 text-xs text-amber-500 border-amber-500/30">
                    <Zap className="h-2.5 w-2.5" /> {xp}
                  </Badge>
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Flame className="h-2.5 w-2.5 text-orange-500" /> {streak}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => { setMoreOpen(false); handleResetAccount(); }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-red-400/80 hover:bg-red-500/10 hover:text-red-400"
              >
                <RotateCcw className="h-4 w-4 shrink-0" /> Reset Account
              </button>
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={async () => {
                  setMoreOpen(false);
                  const supabase = createClient();
                  await supabase.auth.signOut();
                  window.location.href = "/";
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOut className="h-4 w-4 shrink-0" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
