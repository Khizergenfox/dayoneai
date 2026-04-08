export interface UserProfile {
  id: string;
  display_name: string | null;
  role: string | null;
  role_specialization: string | null;
  experience_level: "early" | "mid" | "senior" | "lead" | null;
  industry: string | null;
  concerns: string[];
  goals: string[];
  ai_knowledge_level: string | null;
  tools_used: string[];
  biggest_challenge: string | null;
  learning_style: "visual" | "reading" | "hands_on" | "video" | null;
  onboarding_completed: boolean;
  is_admin?: boolean;
}

export interface UserProgress {
  id: string;
  user_id: string;
  ai_readiness_score: number;
  total_xp: number;
  score_history: ScoreEvent[];
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
  total_sessions_completed: number;
  current_phase: string;
  current_day: number;
}

export interface ScoreEvent {
  date: string;
  score: number;
  change: number;
  reason: string;
  xp?: number;
}

export interface SkillFile {
  id: string;
  user_id: string;
  content: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface SkillUpdateData {
  sessionTopic?: string;
  quizCorrect?: boolean;
  exerciseResponse?: string;
  mentorConversationSummary?: string;
  newInsights?: string[];
}
