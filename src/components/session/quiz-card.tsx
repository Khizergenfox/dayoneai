"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HelpCircle, Check, X, ChevronRight, Trophy } from "lucide-react";
import { AskMentorButton } from "./ask-mentor-button";
import type { SessionQuiz, QuizResponse, SingleQuizAnswer } from "@/types/session";

interface QuizCardProps {
  quizzes: SessionQuiz[];
  savedResponse: QuizResponse | null;
  onAllAnswered: (response: QuizResponse) => void;
}

export function QuizCard({ quizzes, savedResponse, onAllAnswered }: QuizCardProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<SingleQuizAnswer[]>(
    savedResponse?.answers ?? []
  );
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const allDone = answers.length === quizzes.length;
  const quiz = quizzes[currentIndex];
  const currentAnswer = answers.find((a) => a.questionIndex === currentIndex);
  const isAnswered = !!currentAnswer || showExplanation;

  if (!quiz) return null;

  function handleSelect(optionIndex: number) {
    if (isAnswered) return;
    setSelectedOption(optionIndex);
    setShowExplanation(true);

    const correct = optionIndex === quiz.correctAnswer;
    const newAnswer: SingleQuizAnswer = {
      questionIndex: currentIndex,
      selectedAnswer: optionIndex,
      correct,
    };

    const updated = [...answers, newAnswer];
    setAnswers(updated);

    // If all questions answered, notify parent
    if (updated.length === quizzes.length) {
      onAllAnswered({ answers: updated });
    }
  }

  function handleNext() {
    setCurrentIndex((i) => i + 1);
    setSelectedOption(null);
    setShowExplanation(false);
  }

  // Summary view after all answered
  if (allDone && currentIndex >= quizzes.length - 1 && !showExplanation) {
    const correctCount = answers.filter((a) => a.correct).length;
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
          <Trophy className={`h-8 w-8 ${correctCount === quizzes.length ? "text-green-500" : "text-primary"}`} />
          <p className="text-lg font-semibold">
            {correctCount}/{quizzes.length} Correct
          </p>
          <p className="text-sm text-muted-foreground">
            {correctCount === quizzes.length
              ? "Perfect score!"
              : correctCount >= quizzes.length / 2
              ? "Good job! Keep learning."
              : "Keep going — review the explanations."}
          </p>
          <div className="flex gap-1.5">
            {answers.map((a, i) => (
              <div
                key={i}
                className={`h-2 w-8 rounded-full ${a.correct ? "bg-green-500" : "bg-red-500/60"}`}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const displaySelected = currentAnswer?.selectedAnswer ?? selectedOption;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline" className="gap-1 text-xs shrink-0">
            <HelpCircle className="h-3 w-3" />
            <span className="hidden sm:inline">Question </span>{currentIndex + 1}/{quizzes.length}
          </Badge>
          <div className="flex gap-1 flex-wrap justify-end">
            {quizzes.map((_, i) => (
              <div
                key={i}
                className={`max-sm:h-2 max-sm:w-6 h-1.5 w-4 sm:w-6 rounded-full transition-colors ${
                  i < answers.length
                    ? answers[i]?.correct
                      ? "bg-green-500"
                      : "bg-red-500/60"
                    : i === currentIndex
                    ? "bg-primary"
                    : "bg-muted"
                }`}
              />
            ))}
          </div>
        </div>
        <p className="font-medium mt-1">{quiz.question}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2" role="radiogroup" aria-label={`Quiz question ${currentIndex + 1}: ${quiz.question}`}>
          {quiz.options.map((option, i) => {
            const isCorrect = i === quiz.correctAnswer;
            const isSelected = i === displaySelected;

            let borderClass = "border-border hover:border-primary/50 cursor-pointer";
            if (isAnswered) {
              if (isCorrect) {
                borderClass = "border-green-500 bg-green-500/10";
              } else if (isSelected && !isCorrect) {
                borderClass = "border-red-500 bg-red-500/10";
              } else {
                borderClass = "border-border opacity-50";
              }
            }

            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelect(i)}
                onKeyDown={(e) => {
                  if (isAnswered) return;
                  if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                    e.preventDefault();
                    const next = (e.currentTarget.nextElementSibling as HTMLElement);
                    next?.focus();
                  } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const prev = (e.currentTarget.previousElementSibling as HTMLElement);
                    prev?.focus();
                  }
                }}
                disabled={isAnswered}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${borderClass}`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium">
                  {isAnswered && isCorrect ? (
                    <Check className="h-3 w-3 text-green-500" />
                  ) : isAnswered && isSelected ? (
                    <X className="h-3 w-3 text-red-500" />
                  ) : (
                    String.fromCharCode(65 + i)
                  )}
                </span>
                {option}
              </button>
            );
          })}
        </div>

        {showExplanation && (
          <div
            className={`rounded-lg p-3 text-sm ${
              displaySelected === quiz.correctAnswer
                ? "bg-green-500/10 text-green-400"
                : "bg-amber-500/10 text-amber-400"
            }`}
          >
            <p className="font-medium">
              {displaySelected === quiz.correctAnswer
                ? "Correct!"
                : "Not quite — here's why:"}
            </p>
            <p className="mt-1 text-muted-foreground">{quiz.explanation}</p>
            {displaySelected !== quiz.correctAnswer && (
              <div className="mt-2">
                <AskMentorButton
                  context={`I got this quiz question wrong: "${quiz.question}". I answered "${quiz.options[displaySelected ?? 0]}" but the correct answer was "${quiz.options[quiz.correctAnswer]}". Explanation: ${quiz.explanation}. Can you explain this in more detail?`}
                  label="Explain this in detail"
                />
              </div>
            )}
          </div>
        )}

        {showExplanation && currentIndex < quizzes.length - 1 && (
          <Button variant="outline" size="sm" onClick={handleNext} className="w-full">
            Next Question
            <ChevronRight className="ml-1 h-3 w-3" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
