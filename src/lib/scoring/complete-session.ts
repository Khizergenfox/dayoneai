import { createClient } from "@/lib/supabase/client";
import { calculateScoreUpdate, calculateDecay } from "./calculator";
import { updateStreak } from "./streak";
import { addScoreEvent } from "./history";
import type { UserProgress } from "@/types/profile";
import type { QuizResponse } from "@/types/session";

export interface SessionCompletionResult {
  newScore: number;
  scoreChange: number;
  xpGained: number;
  totalXP: number;
  newStreak: number;
  reasons: string[];
  currentDay: number;
  currentPhase: string;
}

function extractQuizResults(
  quizResponse: QuizResponse | null
): { correct: number; total: number } | null {
  if (!quizResponse) return null;

  // New format: answers array
  if (quizResponse.answers && Array.isArray(quizResponse.answers)) {
    const total = quizResponse.answers.length;
    const correct = quizResponse.answers.filter((a) => a.correct).length;
    return { correct, total };
  }

  // Old format: single correct/selectedAnswer fields
  if (typeof quizResponse.correct === "boolean") {
    return { correct: quizResponse.correct ? 1 : 0, total: 1 };
  }

  return null;
}

export async function completeSessionScoring(
  userId: string,
  quizResponse: QuizResponse | null,
  exerciseResponse: string | null
): Promise<SessionCompletionResult> {
  const supabase = createClient();

  const [{ data: progressData }, { data: profileData }] = await Promise.all([
    supabase.from("progress").select("*").eq("user_id", userId).single(),
    supabase.from("profiles").select("experience_level").eq("id", userId).single(),
  ]);

  if (!progressData) {
    throw new Error("Progress record not found");
  }

  const progress = progressData as UserProgress;

  // 1. Apply decay first
  const { newScore: scoreAfterDecay, decay } = calculateDecay(
    progress.ai_readiness_score,
    progress.last_activity_date
  );

  if (decay > 0) {
    await addScoreEvent(
      userId,
      scoreAfterDecay,
      -decay,
      `Score decay: ${decay} days inactive`
    );
  }

  // 2. Calculate score from session
  const streakResult = updateStreak(
    progress.last_activity_date,
    progress.current_streak,
    progress.longest_streak
  );

  const quizResults = extractQuizResults(quizResponse);

  const scoreResult = calculateScoreUpdate({
    currentScore: scoreAfterDecay,
    quizResults,
    exerciseResponse,
    currentStreak: streakResult.currentStreak,
    phase: progress.current_phase,
  });

  // 3. Add score event (with XP)
  const newTotalXP = (progress.total_xp ?? 0) + scoreResult.xpGained;
  await addScoreEvent(
    userId,
    scoreResult.newScore,
    scoreResult.change,
    scoreResult.reasons.filter((r) => !r.startsWith("+0")).join(", "),
    scoreResult.xpGained
  );

  // 4. Determine phase progression (experience-aware thresholds)
  const totalSessions = progress.total_sessions_completed + 1;
  const level = profileData?.experience_level || "early";
  const thresholds = level === "senior"
    ? { roleSpecific: 3, handsOn: 8, stayCurrent: 15 }
    : level === "mid"
    ? { roleSpecific: 5, handsOn: 12, stayCurrent: 20 }
    : { roleSpecific: 8, handsOn: 15, stayCurrent: 22 };

  let newPhase = progress.current_phase;
  if (totalSessions >= thresholds.stayCurrent) newPhase = "stay_current";
  else if (totalSessions >= thresholds.handsOn) newPhase = "hands_on";
  else if (totalSessions >= thresholds.roleSpecific) newPhase = "role_specific";

  // Performance gate: require minimum quiz accuracy to advance phases
  if (newPhase !== progress.current_phase) {
    const history = Array.isArray(progress.score_history) ? progress.score_history : [];
    const quizReasons = history
      .map(e => e.reason)
      .filter(r => r && r.includes("quiz") && r.includes("/"));
    const recentQuizzes = quizReasons.slice(-5);
    let totalCorrect = 0;
    let totalQuestions = 0;
    for (const reason of recentQuizzes) {
      const m = reason.match(/(\d+)\/(\d+)/);
      if (m) { totalCorrect += parseInt(m[1]); totalQuestions += parseInt(m[2]); }
    }
    const avgAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : -1;
    // If quiz accuracy below 40%, hold back (unless no quiz data)
    if (avgAccuracy >= 0 && avgAccuracy < 40) {
      newPhase = progress.current_phase;
    }
  }

  const newDay = progress.current_day + 1;

  // 5. Update progress
  await supabase
    .from("progress")
    .update({
      ai_readiness_score: scoreResult.newScore,
      total_xp: newTotalXP,
      current_streak: streakResult.currentStreak,
      longest_streak: streakResult.longestStreak,
      last_activity_date: new Date().toISOString().split("T")[0],
      total_sessions_completed: totalSessions,
      current_phase: newPhase,
      current_day: newDay,
    })
    .eq("user_id", userId);

  return {
    newScore: scoreResult.newScore,
    scoreChange: scoreResult.change - (decay > 0 ? decay : 0),
    xpGained: scoreResult.xpGained,
    totalXP: newTotalXP,
    newStreak: streakResult.currentStreak,
    reasons: scoreResult.reasons,
    currentDay: newDay,
    currentPhase: newPhase,
  };
}
