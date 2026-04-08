import { createClient } from "@/lib/supabase/client";
import type { ScoreEvent } from "@/types/profile";

export async function addScoreEvent(
  userId: string,
  score: number,
  change: number,
  reason: string,
  xp?: number
): Promise<void> {
  const supabase = createClient();

  // Fetch current history
  const { data } = await supabase
    .from("progress")
    .select("score_history")
    .eq("user_id", userId)
    .single();

  const history: ScoreEvent[] = Array.isArray(data?.score_history)
    ? (data.score_history as ScoreEvent[])
    : [];

  const event: ScoreEvent = {
    date: new Date().toISOString().split("T")[0],
    score,
    change,
    reason,
    ...(xp !== undefined && { xp }),
  };

  history.push(event);

  // Cap at 100 events to prevent unbounded JSONB growth.
  // Phase 4 will migrate this to a separate score_events table.
  const capped = history.slice(-100);

  await supabase
    .from("progress")
    .update({ score_history: capped })
    .eq("user_id", userId);
}
