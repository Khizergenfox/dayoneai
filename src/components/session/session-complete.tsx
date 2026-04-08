"use client";

import { useEffect, useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Flame, Trophy, ArrowRight, TrendingUp, Loader2, Home, Zap } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SessionCompleteProps {
  score: number;
  scoreChange: number;
  xpGained?: number;
  totalXP?: number;
  streak: number;
  displayName: string;
  reasons?: string[];
  currentDay?: number;
  currentPhase?: string;
  elapsedMinutes?: number;
  sessionsToday?: number;
  onStartNext?: () => void;
  startingNext?: boolean;
  onBackToDashboard?: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  foundations: "AI Foundations",
  role_specific: "Role-Specific AI",
  hands_on: "Hands-On Practice",
  stay_current: "Stay Current",
};

// Critical #3: Properly managed confetti with full cleanup
function Confetti({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!active || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const colors = ["#22c55e", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];
    const particles = Array.from({ length: 25 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 100,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 8,
      vy: -Math.random() * 8 - 2,
      size: Math.random() * 4 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      rotation: Math.random() * 360,
    }));

    let frame = 0;
    const maxFrames = 80;

    function animate() {
      // Check canvas still exists (component may have unmounted)
      if (!canvasRef.current || frame >= maxFrames) return;
      const c = canvasRef.current.getContext("2d");
      if (!c) return;

      c.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.vy += 0.15;
        p.y += p.vy;
        p.alpha = Math.max(0, 1 - frame / maxFrames);
        p.rotation += 3;

        c.save();
        c.globalAlpha = p.alpha;
        c.translate(p.x, p.y);
        c.rotate((p.rotation * Math.PI) / 180);
        c.fillStyle = p.color;
        c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        c.restore();
      }

      frame++;
      rafRef.current = requestAnimationFrame(animate);
    }

    rafRef.current = requestAnimationFrame(animate);

    // Cleanup: cancel any pending RAF on unmount
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [active]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export function SessionComplete({
  score,
  scoreChange,
  xpGained,
  totalXP,
  streak,
  displayName,
  reasons,
  currentDay,
  currentPhase,
  elapsedMinutes,
  sessionsToday = 1,
  onStartNext,
  startingNext,
  onBackToDashboard,
}: SessionCompleteProps) {
  const [visibleReasons, setVisibleReasons] = useState<number>(0);
  const [showTotal, setShowTotal] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [scorePulse, setScorePulse] = useState(false);
  const filteredReasons = (reasons ?? []).filter((r) => !r.startsWith("+0"));

  // Staggered score breakdown with proper cleanup
  useEffect(() => {
    if (filteredReasons.length === 0) return;
    setVisibleReasons(0);
    setShowTotal(false);

    const timers: ReturnType<typeof setTimeout>[] = [];
    let i = 0;
    const interval = setInterval(() => {
      i += 1;
      setVisibleReasons(i);
      if (i >= filteredReasons.length) {
        clearInterval(interval);
        const t1 = setTimeout(() => {
          setShowTotal(true);
          setScorePulse(true);
          if (scoreChange >= 5) setShowConfetti(true);
          const t2 = setTimeout(() => setScorePulse(false), 500);
          timers.push(t2);
        }, 400);
        timers.push(t1);
      }
    }, 600);

    return () => {
      clearInterval(interval);
      timers.forEach(t => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleShare() {
    const text = `Day ${streak} of my AI learning journey on DayOneAI! Readiness: ${score}/100 | XP: ${totalXP ?? 0} (+${xpGained ?? 0} today). #DayOneAI`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "My DayOneAI Progress", text });
        return;
      } catch { /* fall through to clipboard */ }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch { /* clipboard failed silently */ }
  }

  return (
    <Card className="relative overflow-hidden border-primary/30 bg-primary/[0.03]">
      <Confetti active={showConfetti} />
      <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
        <Trophy className="h-12 w-12 text-primary" />
        <h3 className="text-xl font-bold">Session Complete!</h3>
        <p className="text-muted-foreground">
          Great work, {displayName}.{elapsedMinutes ? ` ${elapsedMinutes} min well spent.` : " See you tomorrow."}
        </p>

        <div className="flex items-center gap-6">
          <div className="text-center">
            <p className={cn(
              "text-3xl font-bold transition-transform duration-400",
              scorePulse && "scale-110"
            )}>
              {score}
            </p>
            <p className="text-xs text-muted-foreground">Readiness</p>
            {scoreChange !== 0 && showTotal && (
              <p className={`text-sm font-medium animate-in fade-in slide-in-from-bottom-2 ${scoreChange > 0 ? "text-green-500" : "text-red-500"}`}>
                {scoreChange > 0 ? "+" : ""}{scoreChange}
              </p>
            )}
          </div>
          {(xpGained ?? 0) > 0 && (
            <div className="text-center">
              <div className="flex items-center gap-1">
                <Zap className="h-5 w-5 text-amber-500" />
                <p className="text-3xl font-bold text-amber-500">{totalXP ?? 0}</p>
              </div>
              <p className="text-xs text-muted-foreground">Total XP</p>
              {showTotal && (
                <p className="text-sm font-medium text-amber-500 animate-in fade-in slide-in-from-bottom-2">
                  +{xpGained}
                </p>
              )}
            </div>
          )}
          <div className="text-center">
            <div className="flex items-center gap-1">
              <Flame className="h-5 w-5 text-orange-500" />
              <p className="text-3xl font-bold">{streak}</p>
            </div>
            <p className="text-xs text-muted-foreground">Streak</p>
          </div>
        </div>

        {/* Animated score breakdown */}
        {filteredReasons.length > 0 && (
          <div className="w-full max-w-xs rounded-lg bg-muted/50 p-3 text-left">
            <p className="mb-2 flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <TrendingUp className="h-3 w-3" />
              How you earned it
            </p>
            <div className="space-y-1.5">
              {filteredReasons.map((reason, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-center justify-between rounded px-2 py-1 text-xs transition-all duration-300",
                    i < visibleReasons
                      ? "translate-y-0 opacity-100 bg-primary/10"
                      : "translate-y-4 opacity-0"
                  )}
                >
                  <span className="text-foreground/80">{reason.replace(/^\+\d+ (?:for )?/, "")}</span>
                  <span className="font-semibold text-primary">
                    {reason.match(/^\+\d+/)?.[0]}
                  </span>
                </div>
              ))}
            </div>
            {showTotal && scoreChange > 0 && (
              <div className="mt-2 border-t border-border/50 pt-2 flex justify-between text-xs font-bold animate-in fade-in slide-in-from-bottom-1">
                <span>Total today</span>
                <span className="text-primary">+{scoreChange}</span>
              </div>
            )}
          </div>
        )}

        {/* Tomorrow teaser */}
        {currentDay && currentPhase && (
          <div className="w-full max-w-xs rounded-lg border border-border/50 p-3 text-left">
            <p className="text-xs font-medium text-muted-foreground">Tomorrow — Day {currentDay + 1}</p>
            <p className="text-sm font-medium mt-0.5">
              {PHASE_LABELS[currentPhase] || currentPhase}
            </p>
          </div>
        )}

        {/* Smart next session flow */}
        <div className="w-full max-w-xs space-y-2">
          {sessionsToday >= 3 ? (
            <>
              <p className="text-sm text-muted-foreground">
                You&apos;ve completed {sessionsToday} sessions today! That&apos;s above and beyond. Let today&apos;s lessons sink in.
              </p>
              {onBackToDashboard && (
                <Button onClick={onBackToDashboard} className="w-full gap-1">
                  <Home className="h-3 w-3" />
                  Done for Today
                </Button>
              )}
              {onStartNext && (
                <button
                  onClick={onStartNext}
                  disabled={startingNext}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors underline"
                >
                  {startingNext ? "Generating..." : "Start another anyway"}
                </button>
              )}
            </>
          ) : (
            <>
              {sessionsToday >= 2 && (
                <p className="text-xs text-muted-foreground text-center">
                  Most learners absorb more with a break between sessions.
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                {onBackToDashboard && (
                  <Button onClick={onBackToDashboard} className="flex-1 gap-1">
                    <Home className="h-3 w-3" />
                    Done for Today
                  </Button>
                )}
                {onStartNext && (
                  <Button
                    variant="outline"
                    onClick={onStartNext}
                    disabled={startingNext}
                    className="flex-1 gap-1"
                  >
                    {startingNext ? (
                      <><Loader2 className="h-3 w-3 animate-spin" />Generating...</>
                    ) : (
                      <><ArrowRight className="h-3 w-3" />One More</>
                    )}
                  </Button>
                )}
              </div>
            </>
          )}

          <div className="flex justify-center gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={handleShare} className="text-xs">
              Share Progress
            </Button>
            <Link
              href="/mentor"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-xs")}
            >
              Chat with Mentor
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
