"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dumbbell, Copy, Check, Send, Clock, Loader2, MessageCircle, Clipboard } from "lucide-react";
import { callAI } from "@/lib/ai/client";
import { hasApiKey } from "@/lib/crypto/key-manager";
import { getModelForTask } from "@/lib/ai/model-router";
import { PROVIDERS } from "@/lib/ai/providers";
import type { AIProvider } from "@/types/api";
import { AskMentorButton } from "./ask-mentor-button";
import { MarkdownRenderer } from "./markdown-renderer";
import type { SessionExercise } from "@/types/session";

interface ExerciseCardProps {
  exercise: SessionExercise;
  savedResponse: string | null;
  onSubmit: (response: string) => void;
  userId?: string;
  lessonTitle?: string;
  lessonKeyInsight?: string;
  role?: string;
}

export function ExerciseCard({ exercise, savedResponse, onSubmit, userId, lessonTitle, lessonKeyInsight, role }: ExerciseCardProps) {
  const [response, setResponse] = useState(savedResponse || "");
  const [submitted, setSubmitted] = useState(!!savedResponse);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<"good" | "close" | "invalid" | null>(null);
  const [gettingFeedback, setGettingFeedback] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function getAIFeedback(userResponse: string) {
    if (!userId) return;
    setGettingFeedback(true);
    try {
      const primaryProvider = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
      let provider: AIProvider | null = primaryProvider;
      if (!provider || !hasApiKey(provider)) {
        for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
          if (hasApiKey(p)) { provider = p; break; }
        }
      }
      if (!provider) {
        setFeedback(null);
        setGettingFeedback(false);
        return;
      }

      const model = getModelForTask(provider, "mentor_chat");
      const contextParts = [
        role ? `The user is a ${role}.` : "",
        lessonTitle ? `Today's lesson was: "${lessonTitle}".` : "",
        lessonKeyInsight ? `Key insight: "${lessonKeyInsight}".` : "",
      ].filter(Boolean).join(" ");

      const result = await callAI({
        provider,
        model,
        messages: [{
          role: "user",
          content: `You are a strict AI learning coach. Your job is to give HONEST feedback — never praise bad work.

${contextParts}

EXERCISE: "${exercise.title}"
INSTRUCTIONS: "${exercise.instructions}"
${exercise.steps?.length ? `STEPS:\n${exercise.steps.join("\n")}` : ""}

USER'S RESPONSE:
"${userResponse}"

You MUST start your reply with EXACTLY ONE of these tags on the first line, then a newline, then your feedback:
- [VERDICT: GOOD] — the response is a genuine, solid attempt that addresses the exercise well
- [VERDICT: CLOSE] — the response attempts the exercise but is incomplete, shallow, or partially off-target
- [VERDICT: INVALID] — the response is gibberish, a single word, off-topic, or doesn't attempt the exercise at all

If [VERDICT: INVALID], say directly:
- **Issue:** This response doesn't address the exercise. The exercise asks you to [what it asks]. Please try again with a genuine attempt.

Otherwise (GOOD or CLOSE), respond with:
- **Did well:** [one specific thing they did right, referencing their actual words]
- **Missing:** [one thing they skipped or could strengthen, referencing the exercise steps]
- **Try this:** [one concrete, actionable next step]

NEVER tag a non-attempt as GOOD or CLOSE. Be honest. Max 80 words after the verdict line.`,
        }],
        maxTokens: 1000,
      });
      const raw = result.text || "";
      const match = raw.match(/\[VERDICT:\s*(GOOD|CLOSE|INVALID)\]/i);
      if (match) {
        const v = match[1].toUpperCase();
        setVerdict(v === "GOOD" ? "good" : v === "CLOSE" ? "close" : "invalid");
        setFeedback(raw.replace(/\[VERDICT:\s*(GOOD|CLOSE|INVALID)\]\s*/i, "").trim());
      } else {
        setVerdict(null);
        setFeedback(raw);
      }
    } catch {
      setVerdict(null);
      setFeedback("Couldn't get AI feedback right now — your response was saved successfully.");
    }
    setGettingFeedback(false);
  }

  function handleSubmit() {
    if (!response.trim()) return;
    setVerdict(null);
    setFeedback(null);
    onSubmit(response);
    setSubmitted(true);
    getAIFeedback(response);
  }

  async function handleCopy() {
    if (!exercise.promptTemplate) return;
    await navigator.clipboard.writeText(exercise.promptTemplate);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card className="border-green-500/30 bg-green-500/[0.02]">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Badge className="w-fit gap-1 bg-green-500/10 text-green-500 hover:bg-green-500/20 border-green-500/30">
            <Dumbbell className="h-3 w-3" />
            Apply It Now
          </Badge>
          {exercise.estimatedMinutes && (
            <Badge variant="outline" className="gap-1 text-xs">
              <Clock className="h-3 w-3" />
              ~{exercise.estimatedMinutes} min
            </Badge>
          )}
        </div>
        <h3 className="text-lg font-semibold">{exercise.title}</h3>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{exercise.instructions}</p>

        {/* Numbered steps */}
        {exercise.steps && exercise.steps.length > 0 && (
          <div className="space-y-2">
            {exercise.steps.map((step, i) => (
              <div key={i} className="flex gap-3 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-500/10 text-xs font-semibold text-green-500">
                  {i + 1}
                </span>
                <p className="text-sm leading-relaxed pt-0.5">{step}</p>
              </div>
            ))}
          </div>
        )}

        {exercise.promptTemplate && (
          <div className="space-y-2">
            <div className="relative rounded-lg bg-muted p-3">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                Prompt to try:
              </p>
              <pre className="text-xs sm:text-sm whitespace-pre-wrap font-mono overflow-x-auto">
                {exercise.promptTemplate}
              </pre>
            </div>
            <Button
              variant="outline"
              className="w-full gap-2 border-green-500/30 text-green-600 hover:bg-green-500/10"
              onClick={handleCopy}
            >
              {copied ? (
                <><Check className="h-4 w-4" />Copied!</>
              ) : (
                <><Clipboard className="h-4 w-4" />Copy Prompt & Try It</>
              )}
            </Button>
          </div>
        )}

        {!submitted ? (
          <div className="space-y-2">
            <Textarea
              placeholder="How did it go? Share what you tried or learned..."
              value={response}
              onChange={(e) => setResponse(e.target.value)}
              className="min-h-[80px]"
              aria-label="Exercise response"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={handleSubmit} disabled={!response.trim()}>
                <Send className="mr-1 h-3 w-3" />
                Submit
              </Button>
            </div>
          </div>
        ) : (() => {
          const tone =
            verdict === "invalid"
              ? { banner: "bg-red-500/10 text-red-400", border: "border-l-red-500", bg: "bg-red-500/5", icon: "text-red-500", label: "Needs Work", bannerText: "Try again — see feedback below" }
              : verdict === "close"
              ? { banner: "bg-amber-500/10 text-amber-400", border: "border-l-amber-500", bg: "bg-amber-500/5", icon: "text-amber-500", label: "Close — Keep Going", bannerText: "Almost there — see feedback below" }
              : verdict === "good"
              ? { banner: "bg-green-500/10 text-green-400", border: "border-l-green-500", bg: "bg-green-500/5", icon: "text-green-500", label: "Great Work", bannerText: "Nice work — response submitted!" }
              : { banner: "bg-muted text-muted-foreground", border: "border-l-border", bg: "bg-muted/30", icon: "text-muted-foreground", label: "Coach Feedback", bannerText: "Response submitted!" };
          return (
          <div className="space-y-3">
            <div className={`rounded-lg p-3 text-sm ${tone.banner}`}>
              <Check className="mr-1 inline h-3 w-3" />
              {tone.bannerText}
            </div>

            {/* AI Feedback */}
            {gettingFeedback && (
              <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Getting feedback on your response...
              </div>
            )}
            {feedback && (
              <div className={`rounded-lg border-l-3 p-3 ${tone.border} ${tone.bg}`}>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <MessageCircle className={`h-3.5 w-3.5 ${tone.icon}`} />
                  <span className={`text-xs font-medium ${tone.icon}`}>{tone.label}</span>
                </div>
                <div className="text-sm text-foreground/80 leading-relaxed [&_ul]:space-y-1 [&_li]:text-sm [&_strong]:text-foreground">
                  <MarkdownRenderer content={feedback} />
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <AskMentorButton
                context={`I just completed the exercise "${exercise.title}": ${exercise.instructions}. My response was: "${response}". Can you give me more detailed feedback and suggest how to improve?`}
                label="Discuss with Mentor"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSubmitted(false);
                  setFeedback(null);
                  setVerdict(null);
                }}
              >
                Try again
              </Button>
            </div>
          </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
