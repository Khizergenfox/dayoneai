"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { MessageSquarePlus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/feedback/client";
import { getPageLabel } from "@/lib/feedback/page-labels";
import { useFeedbackContext } from "@/lib/feedback/context-store";
import type { FeedbackCategory } from "@/lib/feedback/schema";

const DRAFT_PREFIX = "dayoneai_feedback_draft_";
const THROTTLE_MS = 3000;

const CATEGORIES: { value: FeedbackCategory; label: string }[] = [
  { value: "bug", label: "🐛 Bug" },
  { value: "idea", label: "💡 Idea" },
  { value: "general", label: "💬 Comment" },
];

function loadDraft(path: string): string {
  if (typeof localStorage === "undefined") return "";
  try {
    return localStorage.getItem(DRAFT_PREFIX + path) ?? "";
  } catch {
    return "";
  }
}

function saveDraft(path: string, body: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (body.trim()) {
      localStorage.setItem(DRAFT_PREFIX + path, body);
    } else {
      localStorage.removeItem(DRAFT_PREFIX + path);
    }
  } catch {
    // ignore
  }
}

function clearDraft(path: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(DRAFT_PREFIX + path);
  } catch {
    // ignore
  }
}

export function FeedbackButton() {
  const pathname = usePathname();
  const override = useFeedbackContext();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("general");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Snapshot the path/label when the dialog opens, so back-nav while typing
  // doesn't change which screen the feedback gets tagged with.
  const [snapshotPath, setSnapshotPath] = useState("");
  const [snapshotLabel, setSnapshotLabel] = useState("");

  const lastSubmitRef = useRef<number>(0);

  // Restore the draft for the snapshotted path when the dialog opens.
  useEffect(() => {
    if (open && snapshotPath) {
      setBody(loadDraft(snapshotPath));
    }
  }, [open, snapshotPath]);

  function handleOpenChange(next: boolean) {
    if (next) {
      // Capture path/label snapshot at the moment of opening.
      // Prefer the explicit override (set by deeper components like
      // SessionStepper that know they're on a sub-step within /dashboard).
      // Fall back to URL-based detection for normal pages.
      if (override) {
        setSnapshotPath(override.path);
        setSnapshotLabel(override.label);
      } else {
        const currentPath = pathname || "/";
        setSnapshotPath(currentPath);
        setSnapshotLabel(getPageLabel(currentPath));
      }
      setError(null);
    }
    setOpen(next);
  }

  function handleBodyChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = e.target.value;
    setBody(next);
    if (snapshotPath) {
      saveDraft(snapshotPath, next);
    }
  }

  async function handleSubmit() {
    setError(null);

    // Throttle: prevent rapid-fire submissions
    const now = Date.now();
    if (now - lastSubmitRef.current < THROTTLE_MS) {
      setError("Please wait a moment before sending again.");
      return;
    }

    if (!body.trim()) {
      setError("Feedback can't be empty.");
      return;
    }

    setSubmitting(true);
    try {
      await submitFeedback({
        category,
        body: body.trim(),
        path: snapshotPath,
        page_label: snapshotLabel,
      });
      lastSubmitRef.current = now;
      toast.success("Feedback sent.");
      clearDraft(snapshotPath);
      // Reset and close
      setBody("");
      setCategory("general");
      setOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't send feedback. Try again.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        onClick={() => handleOpenChange(true)}
        size="sm"
        variant="secondary"
        className="fixed z-[60] bottom-[calc(var(--app-bottom-nav-h)+env(safe-area-inset-bottom,0px)+12px)] right-4 md:bottom-6 md:right-6 gap-2 shadow-lg"
        aria-label="Send feedback"
      >
        <MessageSquarePlus className="h-4 w-4" />
        <span className="hidden sm:inline">Feedback</span>
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send feedback</DialogTitle>
            <DialogDescription>Tell us what you noticed.</DialogDescription>
          </DialogHeader>

          {/* Read-only "Sending from" chip */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3" />
            <span>
              Sending from:{" "}
              <span className="font-medium text-foreground">{snapshotLabel || "…"}</span>
            </span>
          </div>

          {/* Category — segmented buttons */}
          <div className="flex gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                disabled={submitting}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                  category === c.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-primary/50"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <Textarea
            value={body}
            onChange={handleBodyChange}
            placeholder="Tell us anything…"
            rows={5}
            maxLength={2000}
            disabled={submitting}
            autoFocus
          />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{body.length}/2000</span>
            {error && <span className="text-destructive">{error}</span>}
          </div>

          <DialogFooter>
            <Button
              onClick={handleSubmit}
              disabled={!body.trim() || submitting}
            >
              {submitting ? "Sending…" : "Send feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
