"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { setUserId, hasApiKey } from "@/lib/crypto/key-manager";
import { generateSkillFile } from "@/lib/skills/generator";
import { getModelForTask } from "@/lib/ai/model-router";
import { PROVIDERS } from "@/lib/ai/providers";
import type { AIProvider } from "@/types/api";
import type { UserProfile } from "@/types/profile";
import { ApiKeySetup } from "@/components/onboarding/api-key-setup";
import { FeedbackButton } from "@/components/feedback/feedback-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Briefcase,
  BarChart3,
  Building2,
  Brain,
  Wrench,
  Target,
  Key,
  Rocket,
} from "lucide-react";
import {
  ROLES,
  ROLE_SPECIALIZATIONS,
  INDUSTRIES,
  EXPERIENCE_LEVELS,
  AI_LEVELS,
  AI_TOOLS,
  GOALS,
} from "./constants";

const STEP_ICONS = [Briefcase, BarChart3, Building2, Brain, Wrench, Target, Key, Rocket];
const TOTAL_STEPS = 8;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [userId, setUserIdState] = useState<string | null>(null);

  // Step 7 verification gate: Next button stays disabled until the user has
  // successfully tested an API key. Initialized from localStorage so a refresh
  // mid-onboarding (or a returning user with onboarding incomplete) doesn't
  // lose the previously-verified provider.
  const [verifiedProvider, setVerifiedProvider] = useState<AIProvider | null>(() => {
    if (typeof window === "undefined") return null;
    for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
      if (hasApiKey(p)) return p;
    }
    return null;
  });

  // Existing form state
  const [role, setRole] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [industry, setIndustry] = useState("");
  const [industrySearch, setIndustrySearch] = useState("");
  const [aiKnowledgeLevel, setAiKnowledgeLevel] = useState("");
  const [toolsUsed, setToolsUsed] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savingStatus, setSavingStatus] = useState("");
  const [progressPercent, setProgressPercent] = useState(0);

  // Animated progress bar: 0 → ~95% while saving, snap to 100% when done
  useEffect(() => {
    if (!saving) {
      if (progressPercent > 0) setProgressPercent(100);
      return;
    }
    setProgressPercent(0);
    const timer = setInterval(() => {
      setProgressPercent(prev => {
        if (prev >= 95) return 95;
        // Fast at start, slows down as it approaches 95%
        const remaining = 95 - prev;
        const increment = Math.max(0.3, remaining * 0.06);
        return Math.min(prev + increment, 95);
      });
    }, 300);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saving]);

  // NEW contextual fields
  const [roleSpecialization, setRoleSpecialization] = useState("");
  const [biggestChallenge, setBiggestChallenge] = useState("");

  useEffect(() => {
    async function init() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserIdState(user.id);
        setUserId(user.id);
      }
    }
    init();
  }, []);

  const filteredRoles = ROLES.filter((r) =>
    r.toLowerCase().includes(roleSearch.toLowerCase())
  );

  const filteredIndustries = INDUSTRIES.filter((i) =>
    i.toLowerCase().includes(industrySearch.toLowerCase())
  );

  // Dynamic specializations for selected role
  const specializations = ROLE_SPECIALIZATIONS[role] || [];

  async function saveStep(data: Record<string, unknown>) {
    if (!userId) return;
    const supabase = createClient();
    await supabase.from("profiles").update(data).eq("id", userId);
  }

  async function handleNext() {
    if (step === 1 && role) {
      await saveStep({ role, role_specialization: roleSpecialization || null });
    } else if (step === 2 && experienceLevel) {
      await saveStep({ experience_level: experienceLevel });
    } else if (step === 3 && industry) {
      await saveStep({ industry });
    } else if (step === 4 && aiKnowledgeLevel) {
      await saveStep({ ai_knowledge_level: aiKnowledgeLevel });
    } else if (step === 5) {
      await saveStep({ tools_used: toolsUsed });
    } else if (step === 6 && goals.length > 0) {
      await saveStep({ goals, biggest_challenge: biggestChallenge || null });
    }
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  }

  async function handleFinish() {
    setSaving(true);
    if (!userId) return;

    const supabase = createClient();

    setSavingStatus("Saving your profile...");
    await supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", userId);

    // Find available provider
    const primaryProvider = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
    let provider: AIProvider | null = primaryProvider;
    if (!provider || !hasApiKey(provider)) {
      for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
        if (hasApiKey(p)) { provider = p; break; }
      }
    }

    if (!provider) {
      // No API key — skip skill generation, tell user
      setSavingStatus("Redirecting to dashboard...");
      await new Promise(r => setTimeout(r, 500));
      router.push("/dashboard");
      router.refresh();
      return;
    }

    // Generate skill file with animated status updates
    try {
      setSavingStatus("Reading your profile...");
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (profileData) {
        // Sequential status updates — each shows once, never repeats
        const statuses = [
          "Finding the best AI model for your plan...",
          "Matching you with the right AI tier...",
          "Analyzing your role and experience...",
          "Mapping AI concepts for your industry...",
          "Identifying tools relevant to your work...",
          "Building your personalized learning path...",
          "Preparing key concepts to learn...",
          "Debunking AI myths in your field...",
          "Setting up your 4-phase curriculum...",
          "Writing your AI readiness profile...",
          "Finalizing your skill file...",
        ];
        let statusIdx = 0;
        setSavingStatus(statuses[0]);
        const statusTimer = setInterval(() => {
          statusIdx += 1;
          if (statusIdx < statuses.length) {
            setSavingStatus(statuses[statusIdx]);
          }
          // Don't loop — last message stays until generation completes
        }, 2500);

        const model = getModelForTask(provider, "skill_generation");
        const skillPromise = generateSkillFile(profileData as UserProfile, provider, model);
        const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 45000));
        const skillContent = await Promise.race([skillPromise, timeoutPromise]);

        clearInterval(statusTimer);

        if (skillContent) {
          setSavingStatus("Saving your skill file...");
          await supabase.from("skill_files").insert({
            user_id: userId,
            content: skillContent,
            version: 1,
          });
        }
      }
    } catch {
      // Skill file generation failed — continue to dashboard
    }

    setSavingStatus("Launching your dashboard...");
    await new Promise(r => setTimeout(r, 300));
    router.push("/dashboard");
    router.refresh();
  }

  function canProceed(): boolean {
    switch (step) {
      case 1: return !!role;
      case 2: return !!experienceLevel;
      case 3: return !!industry;
      case 4: return !!aiKnowledgeLevel;
      case 5: return true;
      case 6: return goals.length >= 1;
      case 7: return verifiedProvider !== null;
      case 8: return true;
      default: return false;
    }
  }

  const stepTitles: Record<number, { title: string; subtitle: string }> = {
    1: { title: "What do you do?", subtitle: "We'll tailor every lesson to your exact role" },
    2: { title: "Tell us about your experience", subtitle: "This helps us skip what you already know" },
    3: { title: "What industry are you in?", subtitle: "AI impacts every industry differently" },
    4: { title: "Where are you with AI?", subtitle: "Be honest — this helps us start at exactly the right level" },
    5: { title: "What AI tools have you tried?", subtitle: "Select any you've used, even casually" },
    6: { title: "What do you want to achieve?", subtitle: "Pick your top goals — these shape your learning path" },
    7: { title: "Set up your AI", subtitle: "Connect your AI provider to power your sessions" },
    8: saving
      ? { title: "Building your AI profile", subtitle: "Your profile personalizes every session and evolves as you learn" }
      : { title: "Your learning path is ready", subtitle: "Here's what we've built for you" },
  };

  const StepIcon = STEP_ICONS[step - 1];
  const { title, subtitle } = stepTitles[step];

  const phaseDuration = aiKnowledgeLevel === "power_user" ? "~2 days"
    : aiKnowledgeLevel === "regular" ? "~4 days"
    : aiKnowledgeLevel === "experimenter" ? "~6 days"
    : "~8 days";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <FeedbackButton />
      <div className="w-full max-w-lg space-y-6">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Step {step} of {TOTAL_STEPS}</span>
            <span>{Math.round((step / TOTAL_STEPS) * 100)}%</span>
          </div>
          <Progress value={(step / TOTAL_STEPS) * 100} className="h-2" />
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <StepIcon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{subtitle}</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {/* Step 1: Role + Dynamic Specialization */}
            {step === 1 && (
              <div className="space-y-3">
                <Input
                  placeholder="Search or type your role..."
                  value={roleSearch}
                  onChange={(e) => {
                    setRoleSearch(e.target.value);
                    if (!ROLES.includes(e.target.value)) {
                      setRole(e.target.value);
                      setRoleSpecialization("");
                    }
                  }}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-sm:max-h-64 max-h-48 overflow-y-auto">
                  {filteredRoles.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => { setRole(r); setRoleSearch(r); setRoleSpecialization(""); }}
                      className={`rounded-lg border p-2.5 text-left text-sm transition-colors ${
                        role === r ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {roleSearch && !ROLES.includes(roleSearch) && (
                  <p className="text-xs text-muted-foreground">
                    Using custom role: <strong>{roleSearch}</strong>
                  </p>
                )}

                {/* Contextual follow-up: Role specialization */}
                {role && specializations.length > 0 && (
                  <div className="overflow-hidden transition-all duration-300 pt-3 border-t border-border/50">
                    <p className="text-sm font-medium mb-2">
                      Nice — what kind of {role}?
                      <span className="text-xs text-muted-foreground font-normal ml-1">(optional)</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {specializations.map((spec) => (
                        <button
                          key={spec.value}
                          type="button"
                          onClick={() => setRoleSpecialization(roleSpecialization === spec.value ? "" : spec.value)}
                          className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                            roleSpecialization === spec.value
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          {spec.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Experience */}
            {step === 2 && (
              <div className="grid gap-3">
                {EXPERIENCE_LEVELS.map((level) => (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => setExperienceLevel(level.value)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      experienceLevel === level.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <p className="font-medium">{level.label}</p>
                    <p className="text-sm text-muted-foreground">{level.description}</p>
                  </button>
                ))}
              </div>
            )}

            {/* Step 3: Industry */}
            {step === 3 && (
              <div className="space-y-3">
                <Input
                  placeholder="Search or type your industry..."
                  value={industrySearch}
                  onChange={(e) => {
                    setIndustrySearch(e.target.value);
                    if (!INDUSTRIES.includes(e.target.value)) setIndustry(e.target.value);
                  }}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-sm:max-h-64 max-h-48 overflow-y-auto">
                  {filteredIndustries.map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => { setIndustry(i); setIndustrySearch(i); }}
                      className={`rounded-lg border p-2.5 text-left text-sm transition-colors ${
                        industry === i ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
                      }`}
                    >
                      {i}
                    </button>
                  ))}
                </div>
                {industrySearch && !INDUSTRIES.includes(industrySearch) && (
                  <p className="text-xs text-muted-foreground">
                    Using custom industry: <strong>{industrySearch}</strong>
                  </p>
                )}
              </div>
            )}

            {/* Step 4: AI Knowledge Level */}
            {step === 4 && (
              <div className="grid gap-3">
                {AI_LEVELS.map((level) => (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => setAiKnowledgeLevel(level.value)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      aiKnowledgeLevel === level.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <p className="font-medium">{level.label}</p>
                    <p className="text-sm text-muted-foreground">{level.description}</p>
                  </button>
                ))}
              </div>
            )}

            {/* Step 5: AI Tools Used */}
            {step === 5 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AI_TOOLS.map((tool) => {
                    const selected = toolsUsed.includes(tool);
                    const isNone = tool === "None yet";
                    return (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => {
                          if (isNone) {
                            setToolsUsed(selected ? [] : ["None yet"]);
                          } else {
                            setToolsUsed((prev) =>
                              selected
                                ? prev.filter((t) => t !== tool)
                                : [...prev.filter((t) => t !== "None yet"), tool]
                            );
                          }
                        }}
                        className={`rounded-lg border p-2.5 text-left text-sm transition-colors ${
                          selected ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
                        } ${isNone ? "col-span-1 sm:col-span-2" : ""}`}
                      >
                        {tool}
                      </button>
                    );
                  })}
                </div>
                {toolsUsed.length > 0 && !toolsUsed.includes("None yet") && (
                  <p className="text-xs text-muted-foreground">
                    {toolsUsed.length} tool{toolsUsed.length !== 1 ? "s" : ""} selected — we&apos;ll build on what you already know
                  </p>
                )}
              </div>
            )}

            {/* Step 6: Goals + Biggest Challenge */}
            {step === 6 && (
              <div className="space-y-3">
                <div className="grid gap-2">
                  {GOALS.map((goal) => {
                    const selected = goals.includes(goal.value);
                    return (
                      <button
                        key={goal.value}
                        type="button"
                        onClick={() =>
                          setGoals((prev) =>
                            selected
                              ? prev.filter((g) => g !== goal.value)
                              : prev.length < 3 ? [...prev, goal.value] : prev
                          )
                        }
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                        }`}
                      >
                        <p className="font-medium text-sm">{goal.label}</p>
                        <p className="text-xs text-muted-foreground">{goal.description}</p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {goals.length}/3 selected {goals.length === 0 && "— pick at least 1"}
                </p>

                {/* Contextual follow-up: Biggest challenge */}
                {goals.length > 0 && (
                  <div className="overflow-hidden transition-all duration-300 pt-3 border-t border-border/50">
                    <p className="text-sm font-medium mb-2">
                      What&apos;s your biggest challenge at work right now?
                      <span className="text-xs text-muted-foreground font-normal ml-1">(optional)</span>
                    </p>
                    <Input
                      value={biggestChallenge}
                      onChange={(e) => setBiggestChallenge(e.target.value.slice(0, 200))}
                      placeholder="e.g., Getting my team to adopt AI tools consistently"
                      maxLength={200}
                    />
                    <p className="text-[10px] text-muted-foreground text-right mt-1">{biggestChallenge.length}/200</p>
                  </div>
                )}
              </div>
            )}

            {/* Step 7: API Key */}
            {step === 7 && (
              <ApiKeySetup
                verifiedProvider={verifiedProvider}
                onVerified={setVerifiedProvider}
              />
            )}

            {/* Step 8: Enhanced Summary */}
            {step === 8 && saving && (
              <div className="flex flex-col items-center gap-6 py-12 text-center">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Sparkles className="h-6 w-6 text-primary animate-pulse" />
                </div>
                <div>
                  <p className="font-medium text-lg">{savingStatus}</p>
                  <p className="text-sm text-muted-foreground mt-1">This takes 10-20 seconds</p>
                </div>
                <div className="w-full max-w-xs">
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${progressPercent}%`, transition: "width 300ms ease" }}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground max-w-sm">
                  This profile drives your personalized curriculum, quizzes, and exercises. It auto-updates after every session to keep your learning path relevant.
                </p>
              </div>
            )}

            {step === 8 && !saving && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted/50 p-4 text-sm space-y-2.5">
                  {/* Role + Specialization */}
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{role}</span>
                    {roleSpecialization && (
                      <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs text-primary">
                        {ROLE_SPECIALIZATIONS[role]?.find(s => s.value === roleSpecialization)?.label || roleSpecialization}
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs">{industry}</span>
                    <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs capitalize">
                      {EXPERIENCE_LEVELS.find(l => l.value === experienceLevel)?.label || experienceLevel}
                    </span>
                  </div>

                  {/* AI Level */}
                  <div className="flex items-center gap-2">
                    <Brain className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">AI Level:</span>
                    <span className="text-xs font-medium">
                      {AI_LEVELS.find(l => l.value === aiKnowledgeLevel)?.label || "Not set"}
                    </span>
                  </div>

                  {/* Tools */}
                  {toolsUsed.length > 0 && !toolsUsed.includes("None yet") && (
                    <div className="flex items-start gap-2">
                      <Wrench className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
                      <span className="text-xs text-muted-foreground">
                        Tools: {toolsUsed.join(", ")}
                      </span>
                    </div>
                  )}

                  {/* Goals */}
                  {goals.length > 0 && (
                    <div className="flex items-start gap-2">
                      <Target className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
                      <div className="flex flex-wrap gap-1">
                        {goals.map(g => (
                          <span key={g} className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                            {GOALS.find(goal => goal.value === g)?.label || g}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Biggest Challenge */}
                  {biggestChallenge && (
                    <div className="rounded-lg bg-muted/50 border border-border/50 p-2.5 mt-2">
                      <p className="text-[10px] text-muted-foreground mb-0.5">Your challenge:</p>
                      <p className="text-xs italic">&ldquo;{biggestChallenge}&rdquo;</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center gap-1 py-3">
                  <p className="text-4xl font-bold text-primary">
                    10<span className="text-xl text-muted-foreground"> / 100</span>
                  </p>
                  <p className="text-xs font-medium text-foreground">Your starting AI Readiness Score</p>
                  <p className="text-[11px] text-muted-foreground text-center max-w-[280px]">
                    Everyone begins here. Complete daily sessions to grow it — your score reflects what you&rsquo;ve actually learned and practiced.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Your learning path:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { phase: "Phase 1", label: aiKnowledgeLevel === "power_user" ? "Fast-Track" : "AI Foundations", active: true, detail: phaseDuration },
                      { phase: "Phase 2", label: "Role-Specific AI", active: false, detail: "Tools for your role" },
                      { phase: "Phase 3", label: "Hands-On Practice", active: false, detail: "Real projects" },
                      { phase: "Phase 4", label: "Stay Current", active: false, detail: "Ongoing" },
                    ].map((p) => (
                      <div
                        key={p.phase}
                        className={`rounded-lg border p-2.5 text-sm ${
                          p.active ? "border-primary bg-primary/10" : "border-border opacity-60"
                        }`}
                      >
                        <p className="text-xs text-muted-foreground">{p.phase}</p>
                        <p className="font-medium">{p.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{p.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 7 gate hint — visible only when an API key has not been verified yet. */}
        {step === 7 && !verifiedProvider && (
          <p className="text-xs text-muted-foreground text-right">
            Save and test your key to continue →
          </p>
        )}

        {/* Navigation */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={() => setStep((s) => Math.max(s - 1, 1))}
            disabled={step === 1}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          {step < TOTAL_STEPS ? (
            <Button onClick={handleNext} disabled={!canProceed()}>
              Next
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={handleFinish} disabled={saving}>
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  {savingStatus || "Building your profile..."}
                </span>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Start Day 1
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
