"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Lock, X, BookOpen, HelpCircle, Dumbbell, Newspaper, ShieldCheck, Lightbulb } from "lucide-react";
import { MarkdownRenderer } from "./markdown-renderer";
import type { DailySession, StoredSession, SingleQuizAnswer } from "@/types/session";
import { normalizeSession } from "@/types/session";

interface DayTimelineProps {
  currentDay: number;
  todayCompleted: boolean;
  pastSessions: StoredSession[];
}

interface PastSessionView {
  index: number;
  label: string;
  session: DailySession;
  stored: StoredSession;
}

export function DayTimeline({ currentDay, todayCompleted, pastSessions }: DayTimelineProps) {
  const [viewing, setViewing] = useState<PastSessionView | null>(null);

  // pastSessions = completed sessions from DB (1 per calendar date, ordered by date ASC)
  // currentDay = total completions counter from progress table (may be > pastSessions.length
  //              if user did multiple sessions on the same day via "Start Another")
  const completedRecords = pastSessions.length;

  if (completedRecords === 0 && !todayCompleted) return null;

  // Build the timeline: show each DB record as a reviewable day
  // Label them Day 1, Day 2, etc. based on their position
  // Then show "today" as the final dot if today isn't already in the completed list
  const todayDate = new Date().toISOString().split("T")[0];
  const todayInPast = pastSessions.some(s => s.session_date === todayDate);

  function selectDay(index: number) {
    if (viewing?.index === index) {
      setViewing(null);
      return;
    }

    const record = pastSessions[index];
    if (!record) return;

    try {
      const rawSession = record.lesson_content as DailySession;
      setViewing({
        index,
        label: `Day ${index + 1}`,
        session: normalizeSession(rawSession),
        stored: record,
      });
    } catch {
      // Bad data
    }
  }

  return (
    <div className="space-y-3">
      {/* Timeline */}
      <div className="overflow-x-auto -mx-2 px-2 pb-1" style={{ scrollSnapType: "x mandatory" }}>
        <div
          className="flex items-center gap-1.5"
          style={(completedRecords + 1) > 6 ? { minWidth: `${(completedRecords + 1) * 56}px` } : undefined}
        >
          {pastSessions.map((s, i) => {
            const isLast = i === pastSessions.length - 1;
            const isViewing = viewing?.index === i;

            return (
              <button
                key={s.id || i}
                onClick={() => selectDay(i)}
                className={`
                  flex flex-col items-center gap-0.5 shrink-0 px-2 py-1.5 rounded-lg transition-all
                  cursor-pointer hover:bg-muted
                  ${isViewing ? "bg-primary/10 ring-1 ring-primary/30" : ""}
                `}
                style={{ scrollSnapAlign: "center" }}
                aria-label={`Day ${i + 1} — click to review`}
              >
                <div
                  className={`
                    flex h-10 w-10 items-center justify-center rounded-full text-xs font-medium transition-all
                    ${isLast
                      ? "bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-background"
                      : "bg-green-500/20 text-green-500"
                    }
                  `}
                >
                  <Check className="h-3.5 w-3.5" />
                </div>
                <span className={`text-[11px] ${isLast ? "font-semibold text-primary" : "text-muted-foreground"}`}>
                  Day {i + 1}
                </span>
              </button>
            );
          })}

          {/* Today dot — only if today doesn't have a completed session */}
          {!todayInPast && (
            <div className="flex flex-col items-center gap-0.5 shrink-0 px-2 py-1.5 rounded-lg" style={{ scrollSnapAlign: "center" }}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-background text-xs font-medium">
                {completedRecords + 1}
              </div>
              <span className="text-[11px] font-semibold text-primary">
                Day {completedRecords + 1}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Expanded past session review */}
      {viewing && (
        <Card className="border-blue-500/30 bg-blue-500/[0.02]">
          <CardContent className="py-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="gap-1 text-xs text-blue-500 border-blue-500/30">
                  {viewing.label} Review
                </Badge>
                <span className="text-[11px] text-muted-foreground">{viewing.stored.session_date}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => setViewing(null)}
                aria-label="Close review"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Lesson */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" />
                Lesson
              </div>
              <h3 className="font-semibold">{viewing.session.lesson.title}</h3>
              <MarkdownRenderer content={viewing.session.lesson.content} />
              <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-2.5">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <p className="text-xs font-medium text-primary">{viewing.session.lesson.keyInsight}</p>
              </div>
            </div>

            {/* Quiz */}
            {viewing.session.quizzes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <HelpCircle className="h-3.5 w-3.5" />
                  Quiz
                  {viewing.stored.quiz_responses &&
                    "answers" in viewing.stored.quiz_responses &&
                    Array.isArray(viewing.stored.quiz_responses.answers) && (
                    <span className="text-green-500 ml-1">
                      {(viewing.stored.quiz_responses.answers as SingleQuizAnswer[]).filter(a => a.correct).length}/
                      {(viewing.stored.quiz_responses.answers as SingleQuizAnswer[]).length} correct
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {viewing.session.quizzes.map((quiz, qi) => {
                    const answers = viewing.stored.quiz_responses &&
                      "answers" in viewing.stored.quiz_responses
                      ? (viewing.stored.quiz_responses.answers as SingleQuizAnswer[])
                      : [];
                    const userAnswer = answers.find(a => a.questionIndex === qi);

                    return (
                      <div key={qi} className="rounded-lg border border-border/50 p-3 space-y-1.5">
                        <p className="text-sm font-medium">{quiz.question}</p>
                        <div className="grid gap-1">
                          {quiz.options.map((opt, oi) => {
                            const isCorrect = oi === quiz.correctAnswer;
                            const isUserPick = userAnswer?.selectedAnswer === oi;
                            let bg = "";
                            if (isCorrect) bg = "bg-green-500/10 border-green-500/30";
                            else if (isUserPick && !isCorrect) bg = "bg-red-500/10 border-red-500/30";

                            return (
                              <div key={oi} className={`flex items-center gap-2 rounded border px-2 py-1 text-xs ${bg || "border-border/30"}`}>
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium">
                                  {isCorrect ? <Check className="h-2.5 w-2.5 text-green-500" /> : String.fromCharCode(65 + oi)}
                                </span>
                                <span className={isCorrect ? "font-medium" : ""}>{opt}</span>
                                {isUserPick && !isCorrect && (
                                  <span className="ml-auto text-[11px] text-red-400">Your answer</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{quiz.explanation}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Exercise */}
            {viewing.stored.exercise_response && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Dumbbell className="h-3.5 w-3.5" />
                  Exercise: {viewing.session.exercise.title}
                </div>
                <p className="text-xs text-muted-foreground">{viewing.session.exercise.instructions}</p>
                <div className="rounded-lg bg-muted/30 p-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground mb-1">Your response:</p>
                  <p className="text-xs whitespace-pre-wrap">{viewing.stored.exercise_response}</p>
                </div>
              </div>
            )}

            {/* Myth Buster (new format) */}
            {viewing.session.mythBuster && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Myth Buster
                </div>
                <p className="text-sm font-medium text-red-500">Myth: {viewing.session.mythBuster.myth}</p>
                <p className="text-xs text-muted-foreground">{viewing.session.mythBuster.reality}</p>
              </div>
            )}

            {/* News (legacy format — old sessions only) */}
            {!viewing.session.mythBuster && viewing.session.newsItem && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Newspaper className="h-3.5 w-3.5" />
                  News
                </div>
                <p className="text-sm font-medium">{viewing.session.newsItem.title}</p>
                <p className="text-xs text-muted-foreground">{viewing.session.newsItem.summary}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
