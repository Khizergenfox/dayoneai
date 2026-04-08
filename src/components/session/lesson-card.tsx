"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MarkdownRenderer } from "./markdown-renderer";
import { AskMentorButton } from "./ask-mentor-button";
import { BookOpen, Lightbulb } from "lucide-react";
import type { SessionLesson } from "@/types/session";

interface LessonCardProps {
  lesson: SessionLesson;
  phase: string;
}

export function LessonCard({ lesson, phase }: LessonCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1 text-xs">
            <BookOpen className="h-3 w-3" />
            Micro-Lesson
          </Badge>
          <Badge variant="secondary" className="text-xs capitalize">
            {phase.replace("_", " ")}
          </Badge>
          {lesson.difficulty && (
            <Badge variant="outline" className="text-xs capitalize">
              {lesson.difficulty}
            </Badge>
          )}
        </div>
        <h3 className="text-lg font-semibold">{lesson.title}</h3>
      </CardHeader>
      <CardContent className="space-y-4">
        <MarkdownRenderer content={lesson.content} />

        <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm font-medium text-primary">{lesson.keyInsight}</p>
        </div>

        <AskMentorButton
          context={`Explain this lesson in more detail: "${lesson.title}". Key insight: ${lesson.keyInsight}. I want to understand the practical implications.`}
          label="Ask about this lesson"
        />
      </CardContent>
    </Card>
  );
}
