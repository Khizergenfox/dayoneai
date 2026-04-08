"use client";

import { BookOpen, BrainCircuit, Wrench, ShieldCheck, Trophy, Check } from "lucide-react";

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  completedSteps: number[];
}

const STEPS = [
  { icon: BookOpen, label: "Lesson", time: "~2 min" },
  { icon: BrainCircuit, label: "Quiz", time: "~1 min" },
  { icon: Wrench, label: "Exercise", time: "~3 min" },
  { icon: ShieldCheck, label: "Myth", time: "~1 min" },
  { icon: Trophy, label: "Done", time: "" },
];

export function StepIndicator({ currentStep, totalSteps, completedSteps }: StepIndicatorProps) {
  const steps = STEPS.slice(0, totalSteps);

  return (
    <>
      {/* Mobile: compact counter + current step */}
      <div className="flex sm:hidden items-center justify-between px-1">
        <div className="flex items-center gap-2">
          {(() => {
            const StepIcon = steps[currentStep]?.icon ?? BookOpen;
            return <StepIcon className="h-4 w-4 text-primary" />;
          })()}
          <span className="text-sm font-medium">{steps[currentStep]?.label}</span>
          {steps[currentStep]?.time && (
            <span className="text-xs text-muted-foreground">{steps[currentStep].time}</span>
          )}
        </div>
        <span className="text-xs text-muted-foreground font-medium bg-muted px-2 py-0.5 rounded-full">
          {currentStep + 1}/{totalSteps}
        </span>
      </div>

      {/* Desktop: full step cards */}
      <div className="hidden sm:flex items-center gap-1" role="progressbar" aria-valuenow={currentStep + 1} aria-valuemax={totalSteps}>
        {steps.map((step, i) => {
          const isCompleted = completedSteps.includes(i);
          const isCurrent = i === currentStep;
          const StepIcon = step.icon;

          return (
            <div key={i} className="flex flex-1 items-center">
              {i > 0 && (
                <div className={`h-0.5 w-4 shrink-0 rounded transition-colors ${
                  i <= currentStep ? "bg-primary" : "bg-muted"
                }`} />
              )}

              <div
                className={`flex flex-1 items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-all ${
                  isCurrent
                    ? "bg-primary/10 border border-primary/30 shadow-sm"
                    : isCompleted
                    ? "bg-muted/50"
                    : "opacity-50"
                }`}
              >
                {isCompleted ? (
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500/20">
                    <Check className="h-3 w-3 text-green-500" />
                  </div>
                ) : (
                  <StepIcon className={`h-4 w-4 ${isCurrent ? "text-primary" : "text-muted-foreground"}`} />
                )}
                <div className="min-w-0">
                  <p className={`text-[11px] font-medium leading-tight truncate ${
                    isCurrent ? "text-primary" : "text-muted-foreground"
                  }`}>
                    {step.label}
                  </p>
                  {step.time && !isCompleted && (
                    <p className="text-[9px] text-muted-foreground leading-tight">{step.time}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
