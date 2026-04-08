export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  streakBroken: boolean;
}

export function updateStreak(
  lastActivityDate: string | null,
  currentStreak: number,
  longestStreak: number
): StreakResult {
  // Use YYYY-MM-DD string comparison to avoid timezone issues
  const todayStr = new Date().toISOString().split("T")[0];

  if (!lastActivityDate) {
    // First ever activity
    return {
      currentStreak: 1,
      longestStreak: Math.max(1, longestStreak),
      streakBroken: false,
    };
  }

  // Compare as local date strings (YYYY-MM-DD)
  const lastStr = lastActivityDate.split("T")[0]; // Handle both "2026-04-05" and "2026-04-05T..." formats

  // Same day — no change to streak
  if (todayStr === lastStr) {
    return {
      currentStreak,
      longestStreak,
      streakBroken: false,
    };
  }

  // Calculate day difference using Date objects with explicit noon to avoid DST issues
  const today = new Date(todayStr + "T12:00:00");
  const last = new Date(lastStr + "T12:00:00");
  const diffDays = Math.round((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));

  // Consecutive day
  if (diffDays === 1) {
    const newStreak = currentStreak + 1;
    return {
      currentStreak: newStreak,
      longestStreak: Math.max(newStreak, longestStreak),
      streakBroken: false,
    };
  }

  // Gap > 1 day — streak broken
  return {
    currentStreak: 1,
    longestStreak,
    streakBroken: true,
  };
}
