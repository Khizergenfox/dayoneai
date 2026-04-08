"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AskMentorButton } from "./ask-mentor-button";
import { ShieldCheck, AlertTriangle, CheckCircle2, Lightbulb, Sparkles } from "lucide-react";
import type { SessionMyth } from "@/types/session";

interface MythBusterCardProps {
  myth: SessionMyth;
  role: string;
}

export function MythBusterCard({ myth, role }: MythBusterCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <Badge variant="outline" className="w-fit gap-1 text-xs">
          <ShieldCheck className="h-3 w-3" />
          Myth Buster · {role}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* MYTH */}
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
          <div className="mb-1 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
            <p className="text-xs font-semibold uppercase tracking-wide text-red-500">
              Myth
            </p>
          </div>
          <p className="text-sm font-medium">{myth.myth}</p>
        </div>

        {/* REALITY */}
        <div className="rounded-lg border border-green-500/20 bg-green-500/5 p-3">
          <div className="mb-1 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
            <p className="text-xs font-semibold uppercase tracking-wide text-green-500">
              Reality
            </p>
          </div>
          <p className="text-sm">{myth.reality}</p>
        </div>

        {/* IMPACT */}
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
          <div className="mb-1 flex items-center gap-1.5">
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
            <p className="text-xs font-medium text-primary">
              What this means for you
            </p>
          </div>
          <p className="text-sm">{myth.impact}</p>
        </div>

        {/* CONFIDENCE */}
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          <p className="text-sm italic text-amber-700 dark:text-amber-400">
            {myth.confidence}
          </p>
        </div>

        <AskMentorButton
          context={`Tell me more about this AI myth: "${myth.myth}". Reality: ${myth.reality}. Impact: ${myth.impact}. Is this myth common in my industry? What should I tell colleagues who believe this?`}
          label="Ask about this myth"
        />
      </CardContent>
    </Card>
  );
}
