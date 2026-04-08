"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { generateDailySession } from "@/lib/session/generator";
import { completeSessionScoring, type SessionCompletionResult } from "@/lib/scoring/complete-session";
import { updateSkillFile } from "@/lib/skills/updater";
import { setUserId, hasApiKey } from "@/lib/crypto/key-manager";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import type { AIProvider } from "@/types/api";
import type { UserProfile, UserProgress } from "@/types/profile";
import type { DailySession, StoredSession, QuizResponse } from "@/types/session";
import { normalizeSession } from "@/types/session";

/** Find the first available AI provider with a configured API key */
function findProvider(): AIProvider | null {
  const primary = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
  if (primary && hasApiKey(primary)) return primary;
  for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
    if (hasApiKey(p)) return p;
  }
  return null;
}

export function useDailySession() {
  const [session, setSession] = useState<DailySession | null>(null);
  const [storedSession, setStoredSession] = useState<StoredSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionsToday, setSessionsToday] = useState(0);
  const [pastSessions, setPastSessions] = useState<StoredSession[]>([]);

  // Critical #5: Concurrency guard — prevent double-generation
  const generatingRef = useRef(false);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const today = new Date().toISOString().split("T")[0];

    const [profileRes, progressRes, todayRes, pastRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("progress").select("*").eq("user_id", user.id).single(),
      supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("session_date", today).order("created_at", { ascending: false }).limit(1),
      supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("completed", true).order("created_at", { ascending: true }),
    ]);

    if (profileRes.data) setProfile(profileRes.data as UserProfile);
    if (progressRes.data) setProgress(progressRes.data as UserProgress);
    if (pastRes.data) setPastSessions(pastRes.data as StoredSession[]);

    const todaySession = todayRes.data?.[0];
    if (todaySession) {
      setStoredSession(todaySession as StoredSession);
      const rawSession = todaySession.lesson_content as DailySession;
      setSession(normalizeSession(rawSession));
      if (todaySession.completed) setSessionsToday(1);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const refreshProgress = useCallback(async () => {
    if (!profile) return;
    const supabase = createClient();
    const [progressRes, pastRes] = await Promise.all([
      supabase.from("progress").select("*").eq("user_id", profile.id).single(),
      supabase.from("daily_sessions").select("*").eq("user_id", profile.id).eq("completed", true).order("created_at", { ascending: true }),
    ]);
    if (progressRes.data) setProgress(progressRes.data as UserProgress);
    if (pastRes.data) setPastSessions(pastRes.data as StoredSession[]);
  }, [profile]);

  async function generate() {
    if (!profile) {
      setError("Profile not loaded yet. Please try again.");
      return;
    }

    // Reject if already generating
    if (generatingRef.current) return;
    generatingRef.current = true;

    setGenerating(true);
    setError(null);
    setSession(null);
    setStoredSession(null);

    try {
      const supabase = createClient();
      const { data: freshProgress } = await supabase
        .from("progress")
        .select("*")
        .eq("user_id", profile.id)
        .single();
      if (freshProgress) setProgress(freshProgress as UserProgress);
      const currentProgress = (freshProgress as UserProgress) || progress;
      if (!currentProgress) {
        throw new Error("Progress data not found.");
      }

      const provider = findProvider();
      if (!provider) {
        throw new Error("No API key configured. Add one in Settings.");
      }

      const { data: skillData } = await supabase
        .from("skill_files")
        .select("content")
        .eq("user_id", profile.id)
        .order("version", { ascending: false })
        .limit(1)
        .single();

      const skillFile = skillData?.content || "No skill file generated yet.";
      const model = getModelForTask(provider, "session_generation");

      // Extract rich past session data (quiz scores, exercise status)
      const pastSessionSummaries = pastSessions.slice(-20).map((s, i) => {
        try {
          const sess = normalizeSession(s.lesson_content as DailySession);
          const quizResp = s.quiz_responses as QuizResponse | null;
          let quizScore = "skipped";
          let quizPercent = -1;

          if (quizResp?.answers && Array.isArray(quizResp.answers) && quizResp.answers.length > 0) {
            const correct = quizResp.answers.filter(a => a.correct).length;
            const total = quizResp.answers.length;
            quizScore = `${correct}/${total}`;
            quizPercent = Math.round((correct / total) * 100);
          }

          return {
            dayNumber: i + 1,
            title: sess.lesson?.title || "Unknown topic",
            quizScore,
            quizPercent,
            exerciseStatus: s.exercise_response ? `submitted (${s.exercise_response.length} chars)` : "skipped",
            phase: s.phase || "foundations",
            mythTitle: sess.mythBuster?.myth,
          };
        } catch {
          return {
            dayNumber: i + 1,
            title: "Unknown topic",
            quizScore: "skipped",
            quizPercent: -1,
            exerciseStatus: "skipped",
            phase: "foundations",
          };
        }
      });

      const generatedSession = await generateDailySession(
        skillFile,
        currentProgress,
        profile,
        provider,
        model,
        pastSessionSummaries
      );

      const today = new Date().toISOString().split("T")[0];

      const { data: incompleteRows } = await supabase
        .from("daily_sessions")
        .select("id")
        .eq("user_id", profile.id)
        .eq("session_date", today)
        .eq("completed", false)
        .limit(1);

      const incomplete = incompleteRows?.[0];

      let saved;
      if (incomplete) {
        const { data, error: updateErr } = await supabase
          .from("daily_sessions")
          .update({
            phase: currentProgress.current_phase,
            lesson_content: generatedSession as unknown as Record<string, unknown>,
            quiz_responses: {} as unknown as Record<string, unknown>,
            exercise_response: null,
            completed: false,
          })
          .eq("id", incomplete.id)
          .select()
          .single();
        if (updateErr) throw updateErr;
        saved = data;
      } else {
        const { data, error: insertErr } = await supabase
          .from("daily_sessions")
          .insert({
            user_id: profile.id,
            session_date: today,
            phase: currentProgress.current_phase,
            lesson_content: generatedSession as unknown as Record<string, unknown>,
          })
          .select()
          .single();
        if (insertErr) throw insertErr;
        saved = data;
      }

      setSession(normalizeSession(generatedSession));
      setStoredSession(saved as StoredSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate session");
    } finally {
      setGenerating(false);
      generatingRef.current = false;
    }
  }

  async function saveQuizResponse(response: QuizResponse) {
    if (!storedSession) return;
    const supabase = createClient();
    await supabase
      .from("daily_sessions")
      .update({ quiz_responses: response as unknown as Record<string, unknown> })
      .eq("id", storedSession.id);

    setStoredSession((prev) => prev ? { ...prev, quiz_responses: response } : null);
  }

  async function saveExerciseResponse(response: string) {
    if (!storedSession) return;
    const supabase = createClient();
    await supabase
      .from("daily_sessions")
      .update({ exercise_response: response })
      .eq("id", storedSession.id);

    setStoredSession((prev) => prev ? { ...prev, exercise_response: response } : null);
  }

  async function completeSession(): Promise<SessionCompletionResult | null> {
    if (!storedSession || !progress || !profile) return null;
    const supabase = createClient();

    await supabase
      .from("daily_sessions")
      .update({ completed: true })
      .eq("id", storedSession.id);

    setStoredSession((prev) => prev ? { ...prev, completed: true } : null);

    // Critical #2 (via stepper): Wrap scoring in try-catch
    let result: SessionCompletionResult | null = null;
    try {
      result = await completeSessionScoring(
        profile.id,
        storedSession.quiz_responses as QuizResponse | null,
        storedSession.exercise_response
      );
    } catch {
      // Scoring failed but session is marked complete — return partial result
      return null;
    }

    if (result) {
      setProgress(prev => prev ? ({
        ...prev,
        ai_readiness_score: result!.newScore,
        total_xp: result!.totalXP,
        current_streak: result!.newStreak,
        total_sessions_completed: prev.total_sessions_completed + 1,
        current_day: result!.currentDay,
        current_phase: result!.currentPhase,
        last_activity_date: new Date().toISOString().split("T")[0],
      }) : prev);
      setSessionsToday(prev => prev + 1);

      // Notify sidebar and other components to refresh
      window.dispatchEvent(new CustomEvent("dayoneai:session-complete"));
    }

    // Critical #1: Pass data as parameters, not closure capture
    const sessionData = session;
    const exerciseResp = storedSession.exercise_response;
    const quizResp = storedSession.quiz_responses as QuizResponse | null;
    const userId = profile.id;

    runSkillUpdate(supabase, userId, sessionData, quizResp, exerciseResp);

    return result;
  }

  return {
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
    reload: loadSession,
    refreshProgress,
    sessionsToday,
    pastSessions,
  };
}

/** Critical #1: Skill update as a standalone function — no stale closures */
function runSkillUpdate(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  sessionData: DailySession | null,
  quizResp: QuizResponse | null,
  exerciseResp: string | null
) {
  if (!sessionData) return;

  (async () => {
    try {
      const provider = findProvider();
      if (!provider) return;

      const { data: skillData } = await supabase
        .from("skill_files")
        .select("*")
        .eq("user_id", userId)
        .order("version", { ascending: false })
        .limit(1)
        .single();

      if (!skillData) return;

      const allCorrect = quizResp?.answers?.every(a => a.correct) ?? false;
      const model = getModelForTask(provider, "skill_update");

      const updated = await updateSkillFile(
        skillData.content,
        {
          sessionTopic: sessionData.lesson.title,
          quizCorrect: allCorrect,
          exerciseResponse: exerciseResp ?? undefined,
          newInsights: [sessionData.lesson.keyInsight],
        },
        provider,
        model
      );

      await supabase
        .from("skill_files")
        .update({
          content: updated,
          version: skillData.version + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", skillData.id);
    } catch (err) {
      console.error("[SkillUpdate] Failed:", err instanceof Error ? err.message : err);
    }
  })();
}

/** Re-export findProvider for use in other components */
export { findProvider };
