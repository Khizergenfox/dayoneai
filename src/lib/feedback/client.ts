"use client";

import { createClient } from "@/lib/supabase/client";
import { feedbackSchema, type FeedbackInput, type FeedbackRow, type FeedbackStatus } from "./schema";

/**
 * Insert a new feedback row for the currently authenticated user.
 * Validates with Zod first, captures browser metadata, returns the inserted row.
 */
export async function submitFeedback(input: FeedbackInput): Promise<FeedbackRow> {
  // 1. Validate
  const parsed = feedbackSchema.parse(input);

  // 2. Get current user
  const supabase = createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) {
    throw new Error("Not signed in.");
  }

  // 3. Capture browser metadata (cheap, useful for triage)
  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : null;
  const viewport =
    typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : null;

  // 4. INSERT and confirm persistence via .select().single()
  const { data, error } = await supabase
    .from("feedbacks")
    .insert({
      user_id: user.id,
      path: parsed.path,
      page_label: parsed.page_label,
      category: parsed.category,
      body: parsed.body,
      user_agent: userAgent,
      viewport: viewport,
    })
    .select()
    .single();

  if (error) throw error;
  if (!data) throw new Error("Insert returned no data.");
  return data as FeedbackRow;
}

/**
 * Admin only: list all feedbacks, joined with the submitter's display name.
 * Mirrors the two-query + Map join pattern used by `getAllUsers` in
 * `src/lib/admin/queries.ts` (the codebase doesn't use embedded PostgREST joins).
 */
export interface FeedbackWithUser extends FeedbackRow {
  user_display_name: string | null;
  user_role: string | null;
}

export async function listFeedbacks(): Promise<FeedbackWithUser[]> {
  const supabase = createClient();

  // 1. Fetch all feedbacks (RLS allows admins to see everything)
  const { data: feedbacks, error: fbErr } = await supabase
    .from("feedbacks")
    .select("*")
    .order("created_at", { ascending: false });
  if (fbErr) throw fbErr;
  if (!feedbacks || feedbacks.length === 0) return [];

  // 2. Fetch the relevant profiles in one query
  const userIds = Array.from(new Set(feedbacks.map((f) => f.user_id)));
  const { data: profiles, error: pErr } = await supabase
    .from("profiles")
    .select("id, display_name, role")
    .in("id", userIds);
  if (pErr) throw pErr;

  // 3. Build lookup map and join in memory
  const profileMap = new Map<string, { display_name: string | null; role: string | null }>();
  (profiles ?? []).forEach((p) => {
    profileMap.set(p.id, { display_name: p.display_name, role: p.role });
  });

  return (feedbacks as FeedbackRow[]).map((f) => ({
    ...f,
    user_display_name: profileMap.get(f.user_id)?.display_name ?? null,
    user_role: profileMap.get(f.user_id)?.role ?? null,
  }));
}

/**
 * Admin only: change the status of a feedback row.
 * Sets `updated_at` explicitly (no DB trigger, matching codebase convention).
 */
export async function updateFeedbackStatus(
  id: string,
  status: FeedbackStatus,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("feedbacks")
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
}
