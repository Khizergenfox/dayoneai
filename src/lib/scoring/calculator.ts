export interface ScoreUpdateResult {
  newScore: number;
  change: number;
  reasons: string[];
  xpGained: number;
}

interface ScoreInput {
  currentScore: number;
  quizResults: { correct: number; total: number } | null;
  exerciseResponse: string | null;
  currentStreak: number;
  phase?: string;
}

const SCORE_CAP = 100;
const SCORE_FLOOR = 5;

const PHASE_CONFIG: Record<string, { weight: number; sessionCap: number; xpMultiplier: number }> = {
  foundations:   { weight: 0.35, sessionCap: 2, xpMultiplier: 1.0 },
  role_specific: { weight: 0.55, sessionCap: 3, xpMultiplier: 1.2 },
  hands_on:      { weight: 0.80, sessionCap: 4, xpMultiplier: 1.5 },
  stay_current:  { weight: 0.65, sessionCap: 3, xpMultiplier: 1.3 },
};

const DEFAULT_PHASE = { weight: 0.5, sessionCap: 3, xpMultiplier: 1.0 };

export function calculateScoreUpdate(input: ScoreInput): ScoreUpdateResult {
  const { currentScore, quizResults, exerciseResponse, currentStreak, phase } = input;
  const config = PHASE_CONFIG[phase ?? ""] ?? DEFAULT_PHASE;

  let rawChange = 0;
  let rawXP = 0;
  const reasons: string[] = [];

  // Session completed: base points
  rawChange += 1;
  rawXP += 5;

  // Quiz scoring
  if (quizResults && quizResults.total > 0) {
    const { correct, total } = quizResults;
    if (correct === total) {
      rawChange += 3;
      rawXP += 15;
      reasons.push(`+${Math.round(3 * config.weight)} readiness, +${Math.round(15 * config.xpMultiplier)} XP for perfect quiz (${correct}/${total})`);
    } else if (correct >= total * 0.5) {
      rawChange += 2;
      rawXP += 10;
      reasons.push(`+${Math.round(2 * config.weight)} readiness, +${Math.round(10 * config.xpMultiplier)} XP for quiz (${correct}/${total})`);
    } else if (correct > 0) {
      rawChange += 1;
      rawXP += 5;
      reasons.push(`+${Math.round(1 * config.weight)} readiness, +${Math.round(5 * config.xpMultiplier)} XP for quiz (${correct}/${total})`);
    } else {
      rawChange += 0.5;
      rawXP += 3;
      reasons.push(`+${Math.round(0.5 * config.weight)} readiness, +${Math.round(3 * config.xpMultiplier)} XP for attempting quiz`);
    }
  }

  // Exercise scoring
  if (exerciseResponse && exerciseResponse.length > 150) {
    rawChange += 3;
    rawXP += 15;
    reasons.push(`+${Math.round(3 * config.weight)} readiness, +${Math.round(15 * config.xpMultiplier)} XP for thoughtful exercise`);
  } else if (exerciseResponse && exerciseResponse.length > 0) {
    rawChange += 1;
    rawXP += 5;
    reasons.push(`+${Math.round(1 * config.weight)} readiness, +${Math.round(5 * config.xpMultiplier)} XP for exercise`);
  } else {
    reasons.push("+0 exercise skipped");
  }

  // Streak bonus
  if (currentStreak >= 7) {
    rawChange += 0.5;
    rawXP += 5;
    reasons.push(`+${Math.round(0.5 * config.weight)} readiness, +${Math.round(5 * config.xpMultiplier)} XP streak bonus`);
  }

  // Apply phase weight + session cap for readiness
  const weightedChange = rawChange * config.weight;
  const cappedChange = Math.min(weightedChange, config.sessionCap);
  const finalChange = Math.max(Math.round(cappedChange), 1); // Always at least +1

  // Calculate XP (uncapped, always grows)
  const xpGained = Math.round(rawXP * config.xpMultiplier);

  // Add base reason
  reasons.unshift(`+${finalChange} readiness (${phase ?? "default"} phase), +${xpGained} XP`);

  // Apply score cap/floor
  let newScore = Math.min(currentScore + finalChange, SCORE_CAP);
  newScore = Math.max(newScore, SCORE_FLOOR);

  return {
    newScore,
    change: newScore - currentScore,
    reasons,
    xpGained,
  };
}

export function calculateDecay(
  currentScore: number,
  lastActivityDate: string | null
): { newScore: number; decay: number } {
  if (!lastActivityDate) return { newScore: currentScore, decay: 0 };

  const last = new Date(lastActivityDate);
  const now = new Date();
  const diffDays = Math.floor(
    (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 3) return { newScore: currentScore, decay: 0 };

  const daysToDecay = diffDays - 2;
  const decay = Math.min(daysToDecay, 10);
  const newScore = Math.max(currentScore - decay, SCORE_FLOOR);

  return { newScore, decay: currentScore - newScore };
}
