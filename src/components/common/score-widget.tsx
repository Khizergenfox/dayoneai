"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Target, Flame, TrendingUp, ChevronDown, ChevronUp, Zap } from "lucide-react";
import type { ScoreEvent, UserProgress } from "@/types/profile";

interface ScoreWidgetProps {
  progress: UserProgress;
}

interface ChartDayData {
  day: string;
  score: number;
  change: number;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartDayData }[] }) {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-semibold">{data.day}: Readiness {data.score}</p>
      {data.change !== 0 && (
        <p className={data.change > 0 ? "text-green-500" : "text-red-500"}>
          {data.change > 0 ? "+" : ""}{data.change} from session
        </p>
      )}
    </div>
  );
}

export function ScoreWidget({ progress }: ScoreWidgetProps) {
  const [expanded, setExpanded] = useState(false);

  const history: ScoreEvent[] = Array.isArray(progress.score_history)
    ? progress.score_history
    : [];

  // Group by session completions (each "completing session" event = one learning day)
  // This handles multiple sessions on the same calendar date correctly
  const sessionEvents = history.filter(e => e.reason?.includes("completing session") || e.reason?.includes("readiness"));
  const chartData: ChartDayData[] = sessionEvents.slice(-30).map((event, i) => ({
    day: `Day ${i + 1}`,
    score: event.score,
    change: event.change,
  }));

  // Weekly stats
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const weekEvents = history.filter(e => new Date(e.date) >= sevenDaysAgo);
  const weekSessions = weekEvents.filter(e => e.reason?.includes("completing session") || e.reason?.includes("readiness")).length;
  const weekPoints = weekEvents.reduce((sum, e) => sum + e.change, 0);
  const weekXP = weekEvents.reduce((sum, e) => sum + (e.xp ?? 0), 0);

  // Most recent change
  const lastEvent = history.length > 0 ? history[history.length - 1] : null;
  const recentChange = lastEvent?.change ?? 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">AI Readiness</CardTitle>
          <div className="flex items-center gap-2">
            {(progress.total_xp ?? 0) > 0 && (
              <Badge variant="outline" className="gap-1 text-amber-500 border-amber-500/30">
                <Zap className="h-3 w-3" />
                {progress.total_xp ?? 0} XP
              </Badge>
            )}
            <Badge variant="outline" className="gap-1">
              <Flame className="h-3 w-3 text-orange-500" />
              {progress.current_streak}
            </Badge>
            <Badge variant="secondary" className="capitalize text-xs">
              {progress.current_phase.replace("_", " ")}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Score + XP + Change */}
        <div className="flex items-center gap-4">
          <div className="relative flex h-20 w-20 items-center justify-center" aria-label={`AI Readiness Score: ${progress.ai_readiness_score} out of 100`}>
            <svg className="absolute h-full w-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50" cy="50" r="42" fill="none"
                stroke="currentColor" strokeWidth="6" className="text-muted"
              />
              <circle
                cx="50" cy="50" r="42" fill="none"
                stroke="currentColor" strokeWidth="6"
                strokeDasharray={`${(progress.ai_readiness_score / 100) * 264} 264`}
                strokeLinecap="round" className="text-primary"
              />
            </svg>
            <span className="text-2xl font-bold">{progress.ai_readiness_score}</span>
          </div>
          <div className="space-y-1">
            {recentChange !== 0 && (
              <div className={`flex items-center gap-1 text-sm font-medium ${recentChange > 0 ? "text-green-500" : "text-red-500"}`} aria-live="polite">
                <TrendingUp className={`h-3 w-3 ${recentChange < 0 ? "rotate-180" : ""}`} />
                {recentChange > 0 ? "+" : ""}{recentChange} readiness today
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Day {progress.current_day} · {progress.total_sessions_completed} sessions
            </p>
          </div>
        </div>

        {/* Weekly stats */}
        {weekSessions > 0 && (
          <div className="flex items-center gap-3 rounded-lg bg-muted/30 px-3 py-2 text-xs">
            <span className="text-muted-foreground">This week:</span>
            <span className="font-medium">{weekSessions} session{weekSessions !== 1 ? "s" : ""}</span>
            <span className="text-muted-foreground">·</span>
            <span className={`font-medium ${weekPoints >= 0 ? "text-green-500" : "text-red-500"}`}>
              {weekPoints > 0 ? "+" : ""}{weekPoints} pts
            </span>
            {weekXP > 0 && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="font-medium text-amber-500">+{weekXP} XP</span>
              </>
            )}
            <span className="text-muted-foreground">·</span>
            <span className="font-medium">{progress.current_phase.replace("_", " ")}</span>
          </div>
        )}

        {/* Chart */}
        {chartData.length <= 1 ? (
          /* Placeholder for 0-1 data points */
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-6 px-4">
            {chartData.length === 1 ? (
              <>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-primary" />
                  <span className="text-sm font-medium">Day 1: Readiness {chartData[0].score}</span>
                </div>
                <div className="h-0.5 w-24 bg-gradient-to-r from-primary/50 to-primary/10 rounded" />
              </>
            ) : null}
            <p className="text-xs text-muted-foreground text-center">
              {chartData.length === 0
                ? "Complete your first session to see your growth chart."
                : "Complete one more session to see your growth chart."}
            </p>
          </div>
        ) : (
          /* Real chart */
          <div className={chartData.length > 6 ? "overflow-x-auto -mx-2 px-2" : ""}>
            <div className="h-28" style={{ minWidth: chartData.length > 6 ? `${chartData.length * 48}px` : undefined, minHeight: "112px" }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={80}>
                <LineChart data={chartData}>
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip content={<CustomTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: "hsl(var(--primary))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Breakdown toggle */}
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="flex w-full items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            aria-expanded={expanded}
          >
            Score breakdown
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}

        {expanded && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {[...history].reverse().slice(0, 8).map((event, i) => (
              <div
                key={i}
                className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0"
              >
                <span className="text-muted-foreground truncate mr-2">
                  {event.date} — {event.reason}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {event.xp && event.xp > 0 && (
                    <span className="text-amber-500 font-medium">+{event.xp} XP</span>
                  )}
                  <span className={`font-medium ${event.change >= 0 ? "text-green-500" : "text-red-500"}`}>
                    {event.change >= 0 ? "+" : ""}{event.change}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
