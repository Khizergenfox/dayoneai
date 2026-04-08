"use client";

import { useState, useEffect } from "react";
import { useDailySession } from "@/hooks/use-daily-session";
import { SessionStepper } from "@/components/session/session-stepper";
import { ScoreWidget } from "@/components/common/score-widget";
import { DayTimeline } from "@/components/session/day-timeline";
import { FeatureTour } from "@/components/common/feature-tour";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Flame, Target, Loader2, Sparkles, AlertCircle, AlertTriangle,
  Play, Trophy, BookOpen, Search, PenLine, BrainCircuit, Zap,
} from "lucide-react";
import { useAssistant } from "@/contexts/assistant-context";
import type { UserProgress, UserProfile, ScoreEvent } from "@/types/profile";
import type { DailySession, StoredSession } from "@/types/session";
import { normalizeSession } from "@/types/session";

const PHASE_LABELS: Record<string, string> = {
  foundations: "AI Foundations",
  role_specific: "Role-Specific AI",
  hands_on: "Hands-On Practice",
  stay_current: "Stay Current",
};

/** Extract a usable first name. If display_name is an email, use the local part. */
function getDisplayFirstName(displayName: string | null): string {
  if (!displayName) return "there";
  if (displayName.includes("@")) {
    const local = displayName.split("@")[0];
    return local.charAt(0).toUpperCase() + local.slice(1);
  }
  return displayName.split(" ")[0] || "there";
}

function getPhaseThresholds(level: string | null) {
  if (level === "senior") return { roleSpecific: 3, handsOn: 8, stayCurrent: 15 };
  if (level === "mid") return { roleSpecific: 5, handsOn: 12, stayCurrent: 20 };
  return { roleSpecific: 8, handsOn: 15, stayCurrent: 22 };
}

function getDaysInactive(lastActivityDate: string | null): number {
  if (!lastActivityDate) return 0;
  const last = new Date(lastActivityDate);
  const now = new Date();
  return Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
}

function getInsightMessage(
  progress: UserProgress,
  name: string,
  daysInactive: number,
  lastLessonTitle: string | null
): string {
  const { current_streak, ai_readiness_score, current_day, score_history } = progress;
  const history: ScoreEvent[] = Array.isArray(score_history) ? score_history : [];

  if (daysInactive >= 3) {
    return `Welcome back, ${name}. Your score dipped while you were away — today's session gets you back on track.`;
  }
  if (current_streak >= 30) {
    return `30-day streak, ${name}. You're in the top tier of consistent learners.`;
  }
  if (current_streak >= 14) {
    return `${current_streak}-day streak! Consistency like yours is rare — keep it up.`;
  }
  if (current_streak >= 7) {
    return `${current_streak}-day streak, ${name}. You're outpacing most learners.`;
  }
  if (lastLessonTitle && current_day > 1) {
    return `Last session: ${lastLessonTitle}. Today we build on that, ${name}.`;
  }
  const recentHistory = history.slice(-3);
  const recentGain = recentHistory.reduce((sum: number, e: ScoreEvent) => sum + (e.change > 0 ? e.change : 0), 0);
  if (recentGain >= 10) {
    return `Your score jumped ${recentGain} points recently. Momentum is building, ${name}.`;
  }
  if (current_day <= 3) {
    return `Day ${current_day + 1} — you're building something real, ${name}. Every session counts.`;
  }
  if (ai_readiness_score >= 70) {
    return `Score ${ai_readiness_score} — you're well ahead of where most people start. Don't stop now.`;
  }
  return `Day ${current_day + 1} of your AI journey. Let's keep the momentum going, ${name}.`;
}

function getWeeklySummary(progress: UserProgress): string | null {
  const history = Array.isArray(progress.score_history) ? progress.score_history : [];
  if (history.length === 0) return null;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const weekEvents = history.filter((e: ScoreEvent) => new Date(e.date) >= sevenDaysAgo);
  const weekSessions = weekEvents.filter((e: ScoreEvent) => e.reason.includes("completing session")).length;
  const weekPoints = weekEvents.reduce((sum: number, e: ScoreEvent) => sum + e.change, 0);

  if (weekSessions === 0) return null;

  const phase = PHASE_LABELS[progress.current_phase] ?? progress.current_phase;
  return `This week: ${weekSessions} session${weekSessions !== 1 ? "s" : ""} · ${weekPoints > 0 ? "+" : ""}${weekPoints} pts · ${phase}`;
}

function PhaseProgressBar({
  progress,
  experienceLevel,
}: {
  progress: UserProgress;
  experienceLevel: string | null;
}) {
  const thresholds = getPhaseThresholds(experienceLevel);
  const sessions = progress.total_sessions_completed;
  const phase = progress.current_phase;

  let current = 0;
  let target = thresholds.roleSpecific;
  let nextPhase = "role_specific";

  if (phase === "foundations") {
    current = sessions;
    target = thresholds.roleSpecific;
    nextPhase = "role_specific";
  } else if (phase === "role_specific") {
    current = sessions - thresholds.roleSpecific;
    target = thresholds.handsOn - thresholds.roleSpecific;
    nextPhase = "hands_on";
  } else if (phase === "hands_on") {
    current = sessions - thresholds.handsOn;
    target = thresholds.stayCurrent - thresholds.handsOn;
    nextPhase = "stay_current";
  } else {
    return null;
  }

  const remaining = Math.max(target - current, 0);
  const pct = Math.min((current / target) * 100, 100);

  return (
    <div className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-1.5">
      <div className="flex items-center justify-between text-xs max-sm:flex-wrap max-sm:gap-2">
        <span className="font-medium max-sm:shrink-0">{PHASE_LABELS[phase]}</span>
        <span className="text-muted-foreground max-sm:break-words max-sm:text-right">
          {remaining > 0
            ? `${remaining} session${remaining !== 1 ? "s" : ""} to ${PHASE_LABELS[nextPhase]}`
            : `${PHASE_LABELS[nextPhase]} unlocked!`}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{current}/{target} sessions</p>
    </div>
  );
}

// Loading animation — loops continuously until content loads
const LOADING_STEPS: { icon: typeof BookOpen; text: string }[] = [
  { icon: BookOpen, text: "Reading your AI profile..." },
  { icon: Search, text: "Checking what's new in {industry}..." },
  { icon: PenLine, text: "Crafting today's lesson for {role}..." },
  { icon: BrainCircuit, text: "Building your quiz..." },
  { icon: Sparkles, text: "Polishing your session..." },
  { icon: BrainCircuit, text: "Fine-tuning the exercises..." },
  { icon: Search, text: "Finding the latest AI news..." },
  { icon: Sparkles, text: "Almost there..." },
];

function GeneratingAnimation({ role, industry }: { role: string; industry: string }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [progressVal, setProgressVal] = useState(0);

  useEffect(() => {
    // Cycle through steps continuously (loops back)
    const stepTimer = setInterval(() => {
      setStepIndex(prev => (prev + 1) % LOADING_STEPS.length);
    }, 2500);

    // Progress bar: fast to 70%, then slow crawl to 95%
    const progressTimer = setInterval(() => {
      setProgressVal(prev => {
        if (prev < 70) return prev + 1.5;
        if (prev < 95) return prev + 0.15;
        return prev;
      });
    }, 100);

    return () => {
      clearInterval(stepTimer);
      clearInterval(progressTimer);
    };
  }, []);

  const step = LOADING_STEPS[stepIndex];
  const StepIcon = step.icon;
  const text = step.text.replace("{industry}", industry || "AI").replace("{role}", role || "you");

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
        <StepIcon className="h-7 w-7 text-primary animate-pulse" />
      </div>
      <p
        key={stepIndex}
        className="text-sm text-muted-foreground animate-in fade-in slide-in-from-bottom-2 duration-400"
      >
        {text}
      </p>
      <div className="w-full max-w-xs">
        <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-200 ease-out"
            style={{ width: `${progressVal}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/** Get the lesson title from the most recent past session */
function getLastLessonTitle(pastSessions: StoredSession[]): string | null {
  if (pastSessions.length === 0) return null;
  const last = pastSessions[pastSessions.length - 1];
  try {
    const session = normalizeSession(last.lesson_content as DailySession);
    return session.lesson?.title ?? null;
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const {
    session,
    storedSession,
    profile,
    progress,
    loading,
    generating,
    error,
    generate,
    saveQuizResponse,
    saveExerciseResponse,
    completeSession,
    refreshProgress,
    sessionsToday,
    pastSessions,
  } = useDailySession();

  const [sessionMode, setSessionMode] = useState(false);
  const { setPageContext } = useAssistant();

  // Auto-resume incomplete session when returning to dashboard
  useEffect(() => {
    if (!loading && storedSession && !storedSession.completed && session) {
      setSessionMode(true);
    }
  }, [loading, storedSession, session]);

  // Push page context for the AI assistant panel
  useEffect(() => {
    if (session && sessionMode) {
      setPageContext({
        page: "dashboard",
        pageDescription: "Active Session",
        promptContext: `User is in an active learning session.\nLesson: "${session.lesson.title}"\nKey Insight: ${session.lesson.keyInsight}\nQuiz topics: ${session.quizzes.map(q => q.question).join("; ")}\nExercise: "${session.exercise.title}"`,
      });
    } else {
      setPageContext({
        page: "dashboard",
        pageDescription: "Dashboard",
        promptContext: progress
          ? `User is on the Dashboard. Day ${progress.current_day}. Score: ${progress.ai_readiness_score}. Phase: ${progress.current_phase}.`
          : "User is on the Dashboard.",
      });
    }
  }, [session, sessionMode, progress, setPageContext]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const displayName = getDisplayFirstName(profile?.display_name ?? null);
  const daysInactive = getDaysInactive(progress?.last_activity_date ?? null);
  const showDecayWarning = daysInactive >= 2 && !(storedSession?.completed);
  const lastLessonTitle = getLastLessonTitle(pastSessions);
  const insightMessage = progress ? getInsightMessage(progress, displayName, daysInactive, lastLessonTitle) : null;
  const weeklySummary = progress ? getWeeklySummary(progress) : null;

  function startSession() {
    setSessionMode(true);
    generate(); // Always generate a fresh session
  }

  function continueSession() {
    setSessionMode(true);
  }

  async function exitSessionMode() {
    setSessionMode(false);
    await refreshProgress();
  }

  // ─── Full-page session mode ───
  if (sessionMode) {
    // Show loading if generating OR if session hasn't loaded yet
    if (generating || (!session && !error)) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-5 sm:p-6">
          <GeneratingAnimation
            role={profile?.role || "Professional"}
            industry={profile?.industry || "Technology"}
          />
        </div>
      );
    }

    if (!session && error) {
      return (
        <div className="mx-auto max-w-2xl space-y-4 px-4 py-5 sm:p-6">
          <Card className="border-destructive/50">
            <CardContent className="flex items-center gap-3 py-4">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
              <div>
                <p className="text-sm text-destructive font-medium">Hmm, the AI stumbled on that one.</p>
                <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
              </div>
            </CardContent>
          </Card>
          <div className="flex gap-2">
            <Button onClick={generate} disabled={generating}>Try Again</Button>
            <Button variant="outline" onClick={() => setSessionMode(false)}>Back to Dashboard</Button>
          </div>
        </div>
      );
    }

    if (session) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-5 sm:p-6 animate-in fade-in duration-300">
          <SessionStepper
            key={`${storedSession?.id}-${storedSession?.completed}`}
            session={session}
            storedSession={storedSession}
            phase={progress?.current_phase ?? "foundations"}
            role={profile?.role ?? "Professional"}
            displayName={displayName}
            score={progress?.ai_readiness_score ?? 10}
            streak={progress?.current_streak ?? 0}
            isCompleted={storedSession?.completed ?? false}
            onSaveQuiz={saveQuizResponse}
            onSaveExercise={saveExerciseResponse}
            onComplete={completeSession}
            onStartNext={generate}
            startingNext={generating}
            isFullPage
            sessionsToday={sessionsToday}
            onBackToDashboard={exitSessionMode}
            userId={profile?.id}
          />
        </div>
      );
    }
  }

  // ─── Dashboard mode ───
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:p-6 animate-in fade-in duration-300">
      <FeatureTour />
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold truncate">Hey, {displayName}</h1>
          {insightMessage ? (
            <p className="text-sm text-muted-foreground max-w-sm mt-0.5">{insightMessage}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Ready for today&apos;s session?</p>
          )}
        </div>
        <div className="flex items-center gap-2" data-tour="score-badges">
          <Badge variant="outline" className="gap-1">
            <Target className="h-3 w-3" />
            {progress?.ai_readiness_score ?? 10}
          </Badge>
          <Badge variant="outline" className="gap-1 text-amber-500 border-amber-500/30">
            <Zap className="h-3 w-3" />
            {progress?.total_xp ?? 0}
          </Badge>
          <Badge variant="outline" className="gap-1">
            <Flame className="h-3 w-3 text-orange-500" />
            {progress?.current_streak ?? 0}
          </Badge>
        </div>
      </div>

      {/* Session CTA — 4 distinct states */}
      <Card data-tour="session-cta">
        <CardContent className="flex flex-col items-center gap-4 py-8">
          {generating ? (
            <GeneratingAnimation
              role={profile?.role || "Professional"}
              industry={profile?.industry || "Technology"}
            />
          ) : (progress?.total_sessions_completed ?? 0) === 0 ? (
            /* State: First ever — never completed any session (highest priority) */
            <>
              <Sparkles className="h-10 w-10 text-primary" />
              <div className="text-center">
                <p className="text-lg font-semibold">Welcome, {displayName}!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Your personalized AI learning path is ready. Let&apos;s begin with your first lesson.
                </p>
              </div>
              <Button onClick={startSession} size="lg" className="gap-2">
                <Sparkles className="h-4 w-4" />
                Start Your First Lesson
              </Button>
              <p className="text-xs text-muted-foreground">Takes about 5 minutes</p>
            </>
          ) : session && !storedSession?.completed ? (
            /* State: Session in progress (not completed yet) */
            <>
              <Play className="h-10 w-10 text-primary" />
              <div className="text-center">
                <p className="font-medium">Session in progress</p>
                <p className="text-sm text-muted-foreground">Pick up where you left off</p>
              </div>
              <Button onClick={continueSession} size="lg" className="gap-2">
                <Play className="h-4 w-4" />
                Continue Session
              </Button>
            </>
          ) : storedSession?.completed ? (
            /* State: Today's session completed */
            <>
              <Trophy className="h-8 w-8 text-green-500" />
              <div className="text-center">
                <p className="font-medium text-green-500">Today&apos;s session complete!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Score: {progress?.ai_readiness_score ?? 10} · Streak: {progress?.current_streak ?? 0} day{(progress?.current_streak ?? 0) !== 1 ? "s" : ""}
                </p>
                {(progress?.total_sessions_completed ?? 0) === 1 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    You completed your first session! Come back tomorrow to keep your streak alive.
                  </p>
                )}
              </div>
              <Button variant="outline" onClick={startSession} size="sm">
                Start Another Session
              </Button>
            </>
          ) : (
            /* State: Returning user, no session today yet */
            <>
              <Sparkles className="h-10 w-10 text-muted-foreground" />
              <div className="text-center">
                <p className="font-medium">Your daily session is ready</p>
                <p className="text-sm text-muted-foreground">5 minutes of personalized AI learning</p>
              </div>
              <Button onClick={startSession} size="lg" className="gap-2">
                <Sparkles className="h-4 w-4" />
                Start Day {(progress?.current_day ?? 0) + 1}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {weeklySummary && (
        <p className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3">{weeklySummary}</p>
      )}

      {showDecayWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-600 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {daysInactive >= 3
              ? `Your score has been decaying — you've been away ${daysInactive} days. Today's session will help recover it.`
              : "One more day away and your score starts to slip. 5 minutes today keeps it climbing!"}
          </span>
        </div>
      )}

      {error && (
        <Card className="border-destructive/50">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
            <div>
              <p className="text-sm text-destructive font-medium">Hmm, the AI stumbled on that one.</p>
              <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Day Timeline */}
      {progress && progress.current_day > 0 && (
        <DayTimeline
          currentDay={progress.current_day}
          todayCompleted={storedSession?.completed ?? false}
          pastSessions={pastSessions}
        />
      )}

      {/* Phase progress */}
      {progress && (
        <div data-tour="phase-progress">
        <PhaseProgressBar
          progress={progress}
          experienceLevel={profile?.experience_level ?? null}
        />
        </div>
      )}

      {/* Score widget */}
      {progress && <ScoreWidget progress={progress} />}
    </div>
  );
}
