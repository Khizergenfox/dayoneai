"use client";

import { useState, useRef, useEffect } from "react";
import { setFeedbackContext } from "@/lib/feedback/context-store";
import { StepIndicator } from "./step-indicator";
import { LessonCard } from "./lesson-card";
import { QuizCard } from "./quiz-card";
import { ExerciseCard } from "./exercise-card";
import { MythBusterCard } from "./myth-buster-card";
import { SessionComplete } from "./session-complete";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DailySession, QuizResponse, StoredSession } from "@/types/session";
import type { SessionCompletionResult } from "@/lib/scoring/complete-session";

interface SessionStepperProps {
  session: DailySession;
  storedSession: StoredSession | null;
  phase: string;
  role: string;
  displayName: string;
  score: number;
  streak: number;
  isCompleted: boolean;
  onSaveQuiz: (response: QuizResponse) => void;
  onSaveExercise: (response: string) => void;
  onComplete: () => Promise<SessionCompletionResult | null>;
  onStartNext?: () => void;
  startingNext?: boolean;
  isFullPage?: boolean;
  sessionsToday?: number;
  onBackToDashboard?: () => void;
  userId?: string;
}

export function SessionStepper({
  session,
  storedSession,
  phase,
  role,
  displayName,
  score,
  streak,
  isCompleted: initialCompleted,
  onSaveQuiz,
  onSaveExercise,
  onComplete,
  onStartNext,
  startingNext,
  isFullPage,
  sessionsToday,
  onBackToDashboard,
  userId,
}: SessionStepperProps) {
  // Determine initial step based on what's already saved
  const hasQuizSaved = !!(storedSession?.quiz_responses && "answers" in storedSession.quiz_responses) ||
    !!(storedSession?.quiz_responses && "correct" in storedSession.quiz_responses);
  const hasExerciseSaved = !!storedSession?.exercise_response;

  const initialStep = initialCompleted ? 4
    : hasExerciseSaved ? 3      // Exercise done → show myth buster
    : hasQuizSaved ? 2          // Quiz done → show exercise
    : 0;                        // Nothing saved → start at lesson

  const [currentStep, setCurrentStep] = useState(initialStep);
  const [quizDone, setQuizDone] = useState(hasQuizSaved);
  const [exerciseDone, setExerciseDone] = useState(hasExerciseSaved);
  const [completed, setCompleted] = useState(initialCompleted);
  const [completionResult, setCompletionResult] = useState<SessionCompletionResult | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const [elapsedMinutes, setElapsedMinutes] = useState<number | undefined>();
  const [completing, setCompleting] = useState(false);

  // Tell the floating FeedbackButton which session step the user is on so
  // feedback gets tagged "Session: Lesson" / "Session: Quiz" / etc. instead of
  // the URL-only "Dashboard" label. The dashboard renders sessions inline,
  // so the URL never changes — the override store is the only signal.
  useEffect(() => {
    const stepLabels = ["Lesson", "Quiz", "Exercise", "Myth", "Complete"];
    const stepSlugs = ["lesson", "quiz", "exercise", "myth", "complete"];
    const idx = Math.max(0, Math.min(currentStep, 4));
    setFeedbackContext({
      path: `/dashboard#${stepSlugs[idx]}`,
      label: `Session: ${stepLabels[idx]}`,
    });
    return () => {
      // Clear when the stepper unmounts (user leaves session via sidebar nav,
      // back-to-dashboard, or completion). Restores normal pathname behavior
      // for the next page the user lands on.
      setFeedbackContext(null);
    };
  }, [currentStep]);

  const TOTAL_STEPS = 5;

  const completedSteps: number[] = [];
  if (currentStep > 0 || completed) completedSteps.push(0);
  if (quizDone || currentStep > 1 || completed) completedSteps.push(1);
  if (exerciseDone || currentStep > 2 || completed) completedSteps.push(2);
  if (currentStep > 3 || completed) completedSteps.push(3);
  if (completed) completedSteps.push(4);

  function canGoNext(): boolean {
    switch (currentStep) {
      case 0: return true;
      case 1: return quizDone;
      case 2: return true;
      case 3: return true;
      default: return false;
    }
  }

  async function handleNext() {
    if (currentStep === 3) {
      if (!completed) {
        setCompleting(true);
        const elapsed = Math.round((Date.now() - startTimeRef.current) / 60000);
        setElapsedMinutes(elapsed > 0 ? elapsed : 1);
        try {
          const result = await onComplete();
          if (result) setCompletionResult(result);
        } catch {
          // Scoring failed — session is still marked complete in DB, proceed to completion screen
        }
        setCompleted(true);
        setCompleting(false);
      }
      setCurrentStep(4);
    } else {
      setCurrentStep((s) => Math.min(s + 1, 4));
    }
  }

  function handlePrev() {
    setCurrentStep((s) => Math.max(s - 1, 0));
  }

  return (
    <div className={isFullPage ? "min-h-[calc(100vh-2rem)]" : ""}>
      {/* Full-page top bar */}
      {isFullPage && (
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-border/50">
          <div className="flex-1">
            <StepIndicator
              currentStep={currentStep}
              totalSteps={TOTAL_STEPS}
              completedSteps={completedSteps}
            />
          </div>
        </div>
      )}

      <div className="space-y-4">
        {/* Non-fullpage step indicator */}
        {!isFullPage && (
          <StepIndicator
            currentStep={currentStep}
            totalSteps={TOTAL_STEPS}
            completedSteps={completedSteps}
          />
        )}

        {/* Step content */}
        <div className="min-h-[300px]">
          {currentStep === 0 && (
            <LessonCard lesson={session.lesson} phase={phase} />
          )}

          {currentStep === 1 && (
            <QuizCard
              quizzes={session.quizzes}
              savedResponse={storedSession?.quiz_responses as QuizResponse | null}
              onAllAnswered={(response) => {
                onSaveQuiz(response);
                setQuizDone(true);
              }}
            />
          )}

          {currentStep === 2 && (
            <ExerciseCard
              exercise={session.exercise}
              savedResponse={storedSession?.exercise_response ?? null}
              onSubmit={(response) => {
                onSaveExercise(response);
                setExerciseDone(true);
              }}
              userId={userId}
              lessonTitle={session.lesson.title}
              lessonKeyInsight={session.lesson.keyInsight}
              role={role}
            />
          )}

          {currentStep === 3 && (
            <MythBusterCard myth={session.mythBuster} role={role} />
          )}

          {currentStep === 4 && (
            <SessionComplete
              score={completionResult?.newScore ?? score}
              scoreChange={completionResult?.scoreChange ?? 0}
              xpGained={completionResult?.xpGained}
              totalXP={completionResult?.totalXP}
              streak={completionResult?.newStreak ?? streak}
              displayName={displayName}
              reasons={completionResult?.reasons}
              currentDay={completionResult?.currentDay}
              currentPhase={completionResult?.currentPhase}
              elapsedMinutes={elapsedMinutes}
              sessionsToday={sessionsToday}
              onStartNext={onStartNext}
              startingNext={startingNext}
              onBackToDashboard={onBackToDashboard}
            />
          )}
        </div>

        {/* Navigation */}
        {currentStep < 4 && (
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePrev}
              disabled={currentStep === 0}
              className="gap-1"
              aria-label="Go to previous step"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>

            <span className="text-xs text-muted-foreground">
              {currentStep + 1} / 4
            </span>

            <Button
              size="sm"
              onClick={handleNext}
              disabled={!canGoNext() || completing}
              className="gap-1"
              aria-label={currentStep === 3 ? "Complete session" : "Go to next step"}
            >
              {completing ? "Saving..." : currentStep === 3 ? "Complete" : "Next"}
              {!completing && <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
