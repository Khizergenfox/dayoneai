import { z } from "zod";

/**
 * Validates feedback before insertion. Mirrors the DB CHECK constraints
 * in `20260407000000_create_feedbacks.sql`.
 */
export const feedbackSchema = z.object({
  category: z.enum(["bug", "idea", "general"]),
  body: z
    .string()
    .trim()
    .min(1, "Feedback can't be empty")
    .max(2000, "Max 2000 characters"),
  path: z.string().min(1),
  page_label: z.string().min(1),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;

export type FeedbackCategory = "bug" | "idea" | "general";
export type FeedbackStatus = "new" | "reviewed" | "resolved" | "wontfix";

/**
 * Database row shape, matching the SQL table.
 */
export interface FeedbackRow {
  id: string;
  user_id: string;
  path: string;
  page_label: string;
  category: FeedbackCategory;
  body: string;
  status: FeedbackStatus;
  admin_note: string | null;
  user_agent: string | null;
  viewport: string | null;
  created_at: string;
  updated_at: string;
}
