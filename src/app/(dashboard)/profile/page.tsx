"use client";

import { useState, useEffect } from "react";
import { useAssistant } from "@/contexts/assistant-context";
import ReactMarkdown from "react-markdown";
import { useSkillFile } from "@/hooks/use-skill-file";
import { useProgress } from "@/hooks/use-progress";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Parse skill file markdown into collapsible sections by ## headers
function parseSkillFileSections(content: string): { title: string; body: string; icon: string }[] {
  const SECTION_ICONS: Record<string, string> = {
    "About Me": "👤",
    "My AI Journey": "🚀",
    "AI Landscape for My Role": "🌐",
    "Key Concepts to Learn": "📚",
    "Tools to Explore": "🔧",
    "Common Myths in My Field": "💡",
    "My Learning Path": "🗺️",
    "Learning Preferences": "⚙️",
    "Session History": "📋",
  };
  const sections: { title: string; body: string; icon: string }[] = [];
  let currentTitle = "";
  let currentBody: string[] = [];

  for (const line of content.split("\n")) {
    if (line.startsWith("## ")) {
      if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim(), icon: SECTION_ICONS[currentTitle] || "📄" });
      currentTitle = line.replace(/^## /, "").trim();
      currentBody = [];
    } else if (currentTitle) {
      currentBody.push(line);
    }
  }
  if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim(), icon: SECTION_ICONS[currentTitle] || "📄" });

  return sections.filter((s) => s.body.length > 10); // skip empty sections
}

function SkillFileSections({ content }: { content: string }) {
  const sections = parseSkillFileSections(content);
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set([sections[0]?.title ?? ""]));

  function toggle(title: string) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  if (sections.length === 0) {
    return <ReactMarkdown>{content}</ReactMarkdown>;
  }

  return (
    <div className="space-y-2">
      {sections.map(({ title, body, icon }) => {
        const isOpen = openSections.has(title);
        return (
          <div key={title} className="rounded-lg border border-border/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggle(title)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium hover:bg-muted/50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <span>{icon}</span>
                {title}
              </span>
              <span className="text-muted-foreground text-xs">{isOpen ? "▲" : "▼"}</span>
            </button>
            {isOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-border/30">
                <article className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{body}</ReactMarkdown>
                </article>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import {
  Loader2,
  Sparkles,
  Edit3,
  Save,
  AlertTriangle,
  Flame,
  TrendingUp,
  Calendar,
  Target,
  Settings,
  Zap,
} from "lucide-react";

export default function ProfilePage() {
  const { skillFile, profile, loading, generating, error, generate, save } =
    useSkillFile();
  const { progress, loading: progressLoading } = useProgress();
  const [editContent, setEditContent] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { setPageContext } = useAssistant();

  useEffect(() => {
    setPageContext({
      page: "profile",
      pageDescription: "My Profile",
      promptContext: skillFile
        ? `User is viewing their AI Profile. Skill file: ${skillFile.content.slice(0, 1000)}`
        : "User is on the Profile page. No skill file yet.",
    });
  }, [skillFile, setPageContext]);

  function handleStartEdit() {
    setEditContent(skillFile?.content || "");
    setEditing(true);
  }

  async function handleSave() {
    setSaving(true);
    await save(editContent);
    setSaving(false);
    setEditing(false);
  }

  if (loading || progressLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-5 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">My AI Profile</h1>
        <p className="text-muted-foreground">
          Your personalized skill file and learning progress
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card>
          <CardContent className="p-4 text-center">
            <Target className="mx-auto mb-1 h-4 w-4 text-muted-foreground" />
            <p className="text-2xl font-bold">{progress?.ai_readiness_score ?? 10}</p>
            <p className="text-xs text-muted-foreground">Readiness</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Zap className="mx-auto mb-1 h-4 w-4 text-amber-500" />
            <p className="text-2xl font-bold text-amber-500">{progress?.total_xp ?? 0}</p>
            <p className="text-xs text-muted-foreground">XP</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Flame className="mx-auto mb-1 h-4 w-4 text-orange-500" />
            <p className="text-2xl font-bold">{progress?.current_streak ?? 0}</p>
            <p className="text-xs text-muted-foreground">Streak</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Calendar className="mx-auto mb-1 h-4 w-4 text-muted-foreground" />
            <p className="text-2xl font-bold">{progress?.total_sessions_completed ?? 0}</p>
            <p className="text-xs text-muted-foreground">Sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="mx-auto mb-1 h-4 w-4 text-muted-foreground" />
            <p className="text-2xl font-bold capitalize">
              {progress?.current_phase?.replace("_", " ") ?? "foundations"}
            </p>
            <p className="text-xs text-muted-foreground">Phase</p>
          </CardContent>
        </Card>
      </div>

      {/* Skill file */}
      {!skillFile ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12">
            <Sparkles className="h-10 w-10 text-muted-foreground" />
            <div className="text-center">
              <p className="font-medium">No skill file yet</p>
              <p className="text-sm text-muted-foreground">
                Generate your personalized AI learning profile
              </p>
            </div>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <Button onClick={generate} disabled={generating}>
              {generating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate Skill File
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="view">
          <TabsList>
            <TabsTrigger value="view">AI Learning Profile</TabsTrigger>
            <TabsTrigger value="edit">Edit</TabsTrigger>
            <TabsTrigger value="score">AI Readiness Score</TabsTrigger>
          </TabsList>

          {error && (
            <p className="mt-2 text-sm text-destructive">{error}</p>
          )}

          <TabsContent value="view" className="mt-4 space-y-4">
            {/* Purpose banner */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Your AI reads this profile before every session</span> to personalize your learning. The more sessions you complete, the smarter it gets.
            </div>

            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">
                  {profile?.display_name || "My"}&apos;s AI Learning Profile
                </p>
                <p className="text-xs text-muted-foreground">
                  {profile?.role} · {profile?.industry} · v{skillFile.version} · Updated {new Date(skillFile.updated_at).toLocaleDateString()}
                </p>
              </div>
              <Badge variant="outline">
                {profile?.experience_level === "early"
                  ? "Early Career"
                  : profile?.experience_level === "mid"
                  ? "Mid-Level"
                  : "Senior"}
              </Badge>
            </div>

            {/* Collapsible sections */}
            <SkillFileSections content={skillFile.content} />

            {/* Subtle regenerate link */}
            <p className="text-center text-xs text-muted-foreground">
              Want to regenerate?{" "}
              <Link href="/settings" className="underline underline-offset-2 hover:text-foreground inline-flex items-center gap-1">
                <Settings className="h-3 w-3" />Settings → Skill File
              </Link>
            </p>
          </TabsContent>

          <TabsContent value="edit" className="mt-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  <CardDescription>
                    Editing your skill file changes how the AI personalizes your
                    experience
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {!editing ? (
                  <div className="space-y-4">
                    <pre className="max-h-96 overflow-y-auto rounded-lg bg-muted p-4 text-sm whitespace-pre-wrap font-mono max-sm:whitespace-pre max-sm:overflow-x-auto">
                      {skillFile.content}
                    </pre>
                    <Button onClick={handleStartEdit}>
                      <Edit3 className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="max-sm:min-h-[160px] min-h-[200px] sm:min-h-[400px] font-mono text-sm"
                    />
                    <div className="flex gap-2">
                      <Button onClick={handleSave} disabled={saving}>
                        {saving ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="mr-2 h-4 w-4" />
                        )}
                        Save
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setEditing(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="score" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>AI Readiness Score</CardTitle>
                <CardDescription>
                  Your score reflects how equipped you are to navigate AI in
                  your role
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Score display */}
                <div className="flex items-center justify-center py-6">
                  <div className="relative flex h-32 w-32 items-center justify-center">
                    <svg className="absolute h-full w-full -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="6"
                        className="text-muted"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="6"
                        strokeDasharray={`${((progress?.ai_readiness_score ?? 10) / 100) * 283} 283`}
                        strokeLinecap="round"
                        className="text-primary"
                      />
                    </svg>
                    <span className="text-3xl font-bold">
                      {progress?.ai_readiness_score ?? 10}
                    </span>
                  </div>
                </div>

                <Separator />

                {/* How scoring works */}
                <div>
                  <p className="mb-3 text-sm font-medium">How Scoring Works</p>
                  <div className="rounded-lg border border-border/50 overflow-hidden text-sm">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-muted/50 text-xs text-muted-foreground">
                          <th className="px-3 py-2 text-left font-medium">Action</th>
                          <th className="px-3 py-2 text-right font-medium">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/30">
                        {[
                          { action: "Complete a session", points: "+1 readiness, +5 XP" },
                          { action: "Perfect quiz (all correct)", points: "+3 readiness, +15 XP" },
                          { action: "Quiz ≥ 50% correct", points: "+2 readiness, +10 XP" },
                          { action: "Any quiz attempt", points: "+1 readiness, +5 XP" },
                          { action: "Thorough exercise (150+ chars)", points: "+3 readiness, +15 XP" },
                          { action: "Any exercise response", points: "+1 readiness, +5 XP" },
                          { action: "7-day streak", points: "+0.5 readiness, +5 XP" },
                          { action: "Phase multiplier", points: "0.35x-0.8x readiness, 1.0x-1.5x XP" },
                          { action: "Miss 3+ days (decay)", points: "−1 readiness/day (XP safe)" },
                        ].map(({ action, points }) => (
                          <tr key={action}>
                            <td className="px-3 py-2 text-foreground/80">{action}</td>
                            <td className="px-3 py-2 text-right font-mono font-medium text-primary">{points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Readiness: 5-100 (decays) · XP: uncapped (permanent)</p>
                </div>

                <Separator />

                {/* Score history */}
                <div>
                  <p className="mb-3 text-sm font-medium">Score History</p>
                  {progress?.score_history && progress.score_history.length > 0 ? (
                    <div className="space-y-2">
                      {[...progress.score_history].reverse().slice(0, 10).map((event, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm"
                        >
                          <span className="text-muted-foreground">
                            {event.date} — {event.reason}
                          </span>
                          <span
                            className={
                              event.change >= 0
                                ? "text-green-500"
                                : "text-red-500"
                            }
                          >
                            {event.change >= 0 ? "+" : ""}
                            {event.change}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No history yet. Complete your first daily session to start
                      tracking.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
