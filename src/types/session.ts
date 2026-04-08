export interface DailySession {
  greeting: string;
  lesson: SessionLesson;
  quizzes: SessionQuiz[];
  exercise: SessionExercise;
  mythBuster: SessionMyth;
  /** @deprecated Old sessions used newsItem. Kept for backward compat. */
  newsItem?: SessionNews;
  /** @deprecated Old format had singular quiz. Kept for backward compat. */
  quiz?: SessionQuiz;
}

export interface SessionLesson {
  title: string;
  content: string;
  keyInsight: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
}

export interface SessionQuiz {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
}

export interface SessionExercise {
  title: string;
  instructions: string;
  steps?: string[];
  promptTemplate?: string;
  estimatedMinutes?: number;
}

export interface SessionMyth {
  myth: string;
  reality: string;
  impact: string;
  confidence: string;
}

/** @deprecated Replaced by SessionMyth. Kept for old session backward compat. */
export interface SessionNews {
  title: string;
  summary: string;
  whyItMatters: string;
  source: string;
  url?: string;
  publishedDate?: string;
}

export interface StoredSession {
  id: string;
  user_id: string;
  session_date: string;
  phase: string;
  lesson_content: DailySession;
  quiz_responses: QuizResponse;
  exercise_response: string | null;
  completed: boolean;
  created_at: string;
}

export interface SingleQuizAnswer {
  questionIndex: number;
  selectedAnswer: number;
  correct: boolean;
}

export interface QuizResponse {
  answers?: SingleQuizAnswer[];
  /** @deprecated Old format fields, kept for backward compat */
  selectedAnswer?: number;
  correct?: boolean;
}

/**
 * Normalize a loaded session to handle backward compatibility.
 * - Old quiz format: `quiz` (singular) → wraps into `quizzes[]`
 * - Old news format: `newsItem` → converts to `mythBuster`
 */
export function normalizeSession(session: DailySession): DailySession {
  let normalized = { ...session };

  // Quiz normalization
  if (!normalized.quizzes || !Array.isArray(normalized.quizzes) || normalized.quizzes.length === 0) {
    if (normalized.quiz) {
      normalized.quizzes = [normalized.quiz];
    } else {
      normalized.quizzes = [];
    }
  }

  // Myth normalization — convert old newsItem to mythBuster
  if (!normalized.mythBuster && normalized.newsItem) {
    normalized.mythBuster = {
      myth: normalized.newsItem.title,
      reality: normalized.newsItem.summary,
      impact: normalized.newsItem.whyItMatters,
      confidence: "Your curiosity about AI is already a competitive advantage.",
    };
  }

  // Exercise normalization — ensure promptTemplate exists
  if (normalized.exercise && !normalized.exercise.promptTemplate) {
    normalized.exercise = {
      ...normalized.exercise,
      promptTemplate: `You are an AI assistant helping a professional. ${normalized.exercise.instructions} Provide a structured, actionable response with specific examples.`,
    };
  }

  // Fallback if neither exists
  if (!normalized.mythBuster) {
    normalized.mythBuster = {
      myth: "AI will make your job obsolete",
      reality: "AI augments roles rather than replacing them. Studies show AI adoption typically changes 10-30% of task composition while creating new responsibilities.",
      impact: "Understanding AI tools makes you more valuable, not less.",
      confidence: "You're already ahead by learning about AI proactively.",
    };
  }

  return normalized;
}
