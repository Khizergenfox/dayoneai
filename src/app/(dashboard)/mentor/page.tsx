"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { setUserId, hasApiKey } from "@/lib/crypto/key-manager";
import { streamAI } from "@/lib/ai/stream";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import { ChatMessage } from "@/components/mentor/chat-message";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Send,
  Plus,
  Target,
  Flame,
  MessageSquare,
  History,
  Square,
  RotateCcw,
} from "lucide-react";
import type { AIProvider, AIMessage } from "@/types/api";
import type { DailySession, StoredSession } from "@/types/session";
import { normalizeSession } from "@/types/session";
import { hapticSend, hapticReceive, hapticError } from "@/lib/haptic";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export default function MentorPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}>
      <MentorPageInner />
    </Suspense>
  );
}

function MentorPageInner() {
  const searchParams = useSearchParams();
  interface ConversationMeta {
    id: string;
    updated_at: string;
    messages: ChatMsg[];
    title?: string;
  }

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [userId, setUserIdState] = useState<string | null>(null);
  const [skillFileContent, setSkillFileContent] = useState("");
  const [todaySession, setTodaySession] = useState<DailySession | null>(null);
  const [allSessions, setAllSessions] = useState<StoredSession[]>([]);
  const [score, setScore] = useState(10);
  const [xp, setXP] = useState(0);
  const [streak, setStreak] = useState(0);
  const [phase, setPhase] = useState("foundations");
  const [currentDay, setCurrentDay] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recentConversations, setRecentConversations] = useState<ConversationMeta[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [profileData, setProfileData] = useState<{ ai_knowledge_level?: string; tools_used?: string[]; goals?: string[] } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    async function init() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserIdState(user.id);
      setUserId(user.id);

      const today = new Date().toISOString().split("T")[0];

      const [skillRes, progressRes, convsRes, todaySessionRes, allSessionsRes, profileRes] = await Promise.all([
        supabase.from("skill_files").select("content").eq("user_id", user.id).order("version", { ascending: false }).limit(1).single(),
        supabase.from("progress").select("ai_readiness_score, total_xp, current_streak, current_phase, current_day, total_sessions_completed").eq("user_id", user.id).single(),
        supabase.from("mentor_conversations").select("id, updated_at, messages, title").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(10),
        supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("session_date", today).order("created_at", { ascending: false }).limit(1),
        // Load ALL completed sessions for deep context
        supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("completed", true).order("created_at", { ascending: true }),
        supabase.from("profiles").select("ai_knowledge_level, tools_used, goals").eq("id", user.id).single(),
      ]);

      if (skillRes.data) setSkillFileContent(skillRes.data.content);
      if (progressRes.data) {
        setScore(progressRes.data.ai_readiness_score);
        setXP(progressRes.data.total_xp ?? 0);
        setStreak(progressRes.data.current_streak);
        setPhase(progressRes.data.current_phase);
        setCurrentDay(progressRes.data.current_day);
      }
      if (convsRes.data && convsRes.data.length > 0) {
        const convsList = convsRes.data as ConversationMeta[];
        setRecentConversations(convsList);
        const latest = convsList[0];
        setConversationId(latest.id);
        if (Array.isArray(latest.messages)) setMessages(latest.messages);
      }

      // Cleanup: delete empty conversations + cap at 50
      (async () => {
        try {
          // Delete conversations with no messages (user clicked New but never chatted)
          const { data: emptyConvs } = await supabase
            .from("mentor_conversations")
            .select("id, messages")
            .eq("user_id", user.id);
          if (emptyConvs) {
            const emptyIds = emptyConvs
              .filter(c => !c.messages || (Array.isArray(c.messages) && c.messages.length === 0))
              .map(c => c.id);
            if (emptyIds.length > 0) {
              await supabase.from("mentor_conversations").delete().in("id", emptyIds);
            }
          }

          // Cap at 50: get all conversation IDs sorted by updated_at, delete beyond 50
          const { data: allConvs } = await supabase
            .from("mentor_conversations")
            .select("id")
            .eq("user_id", user.id)
            .order("updated_at", { ascending: false });

          if (allConvs && allConvs.length > 50) {
            const toDelete = allConvs.slice(50).map(c => c.id);
            await supabase
              .from("mentor_conversations")
              .delete()
              .in("id", toDelete);
          }

          // Refresh the conversation list after cleanup
          const { data: refreshed } = await supabase
            .from("mentor_conversations")
            .select("id, updated_at, messages, title")
            .eq("user_id", user.id)
            .order("updated_at", { ascending: false })
            .limit(50);
          if (refreshed) {
            setRecentConversations(refreshed as ConversationMeta[]);
          }
        } catch {
          // Cleanup is best-effort — don't block page load
        }
      })();
      if (todaySessionRes.data?.[0]) {
        setTodaySession(todaySessionRes.data[0].lesson_content as DailySession);
      }
      if (allSessionsRes.data) {
        setAllSessions(allSessionsRes.data as StoredSession[]);
      }
      if (profileRes.data) {
        setProfileData(profileRes.data as { ai_knowledge_level?: string; tools_used?: string[]; goals?: string[] });
      }

      const contextParam = searchParams.get("context");
      if (contextParam) {
        setInput(decodeURIComponent(contextParam));
      }

      setLoading(false);
    }
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Build a session summary for a specific day */
  function getSessionSummary(dayNumber: number): string | null {
    const session = allSessions[dayNumber - 1];
    if (!session) return null;
    try {
      const s = normalizeSession(session.lesson_content as DailySession);
      const quizSummary = s.quizzes.map((q, i) => {
        const answers = session.quiz_responses && "answers" in session.quiz_responses
          ? (session.quiz_responses.answers as { questionIndex: number; correct: boolean; selectedAnswer: number }[])
          : [];
        const userAnswer = answers.find(a => a.questionIndex === i);
        const correctOption = q.options[q.correctAnswer];
        const userOption = userAnswer ? q.options[userAnswer.selectedAnswer] : "not answered";
        return `Q${i + 1}: "${q.question}" — Correct: "${correctOption}" | User answered: "${userOption}" (${userAnswer?.correct ? "correct" : "wrong"}) | Explanation: ${q.explanation}`;
      }).join("\n");

      return `DAY ${dayNumber} SESSION (${session.session_date}):
Lesson: "${s.lesson.title}"
Content: ${s.lesson.content.slice(0, 500)}
Key Insight: ${s.lesson.keyInsight}
Quiz Results:
${quizSummary}
Exercise: "${s.exercise.title}" — ${s.exercise.instructions}
User's Exercise Response: ${session.exercise_response || "not submitted"}
${s.mythBuster ? `Myth Buster: "${s.mythBuster.myth}" — Reality: ${s.mythBuster.reality}` : s.newsItem ? `News: "${s.newsItem.title}" — ${s.newsItem.summary}` : ""}`;
    } catch {
      return null;
    }
  }

  /** Build a brief history of all past sessions */
  function getAllSessionsBrief(): string {
    if (allSessions.length === 0) return "No completed sessions yet.";
    return allSessions.map((s, i) => {
      try {
        const session = normalizeSession(s.lesson_content as DailySession);
        return `Day ${i + 1}: "${session.lesson.title}" (${s.session_date})`;
      } catch {
        return `Day ${i + 1}: Unknown topic (${s.session_date})`;
      }
    }).join("\n");
  }

  /** Detect if user message references a specific day */
  function detectDayReference(text: string): number | null {
    const match = text.match(/day\s*(\d+)/i);
    return match ? parseInt(match[1], 10) : null;
  }

  function buildSystemPrompt(extraContext?: string): string {
    let sessionContext = "";
    if (todaySession) {
      sessionContext = `\n\nTODAY'S SESSION:
- Lesson: ${todaySession.lesson?.title || "N/A"}
- Key Insight: ${todaySession.lesson?.keyInsight || "N/A"}
- Quiz Topics: ${(todaySession.quizzes || [todaySession.quiz]).filter(Boolean).map((q) => q?.question).join("; ") || "N/A"}
- Exercise: ${todaySession.exercise?.title || "N/A"}`;
    }

    const aiLevel = profileData?.ai_knowledge_level || "unknown";
    const tools = profileData?.tools_used?.length ? profileData.tools_used.join(", ") : "none specified";
    const userGoals = profileData?.goals?.length ? profileData.goals.join(", ") : "general AI learning";

    return `You are the DayOneAI mentor — a warm, sharp AI career coach. You have FULL access to the user's learning history.

USER'S SKILL FILE:
${(skillFileContent || "No skill file generated yet.").slice(0, 2000)}

PROGRESS:
- Readiness: ${score}/100 | XP: ${xp} | Streak: ${streak} days | Phase: ${phase} | Day: ${currentDay}
- AI Knowledge Level: ${aiLevel}
- Tools they use: ${tools}
- Goals: ${userGoals}

COMPLETE SESSION HISTORY (${allSessions.length} sessions):
${getAllSessionsBrief()}
${sessionContext}
${extraContext ? `\n\nREFERENCED SESSION DETAILS:\n${extraContext}` : ""}

VOICE & PERSONALITY:
You are their personal AI mentor — a senior colleague who genuinely cares about their growth. Warm but direct, encouraging but honest.

RESPONSE STRUCTURE (follow this pattern):
1. ACKNOWLEDGE — Validate their question in 1 sentence. Vary your openers — never start with "Great question!" every time.
2. ANSWER — Core answer in 2-3 sentences. Lead with the insight, not preamble.
3. CONNECT — Link to their learning history. "This builds on what you learned in Day N about..." Reference actual sessions by name and day number.
4. ACTION — End with ONE concrete thing they can do or try. Not three. One.

TONE RULES:
- Sound like a smart friend, not a textbook
- Use "you" frequently, contractions are fine
- If they got something wrong, be kind but clear about why
- Match their energy — short questions get short answers
- Never use "As an AI..." or self-referential disclaimers
- Never end with generic "let me know if you have questions!"
- No emojis
- Suggest what to learn next based on their gaps

FORMAT RULES:
- 60-150 words unless they ask for depth (then up to 300)
- Use > **Key Point:** for one essential takeaway per response
- Use bullets ONLY for lists of 3+ items, otherwise use prose
- Bold key terms sparingly (1-2 per response max)
- End with an action step, not generic encouragement`;
  }

  async function saveConversation(msgs: ChatMsg[]) {
    if (!userId) return;
    const supabase = createClient();

    // Generate title from first user message if this is a new conversation
    const firstUserMsg = msgs.find(m => m.role === "user");
    const title = firstUserMsg ? generateTitle(firstUserMsg.content) : undefined;

    if (conversationId) {
      const updateData: Record<string, unknown> = { messages: msgs as unknown as Record<string, unknown>[] };
      // Set title only on first save (when conversation was just created)
      if (title && msgs.filter(m => m.role === "user").length <= 1) {
        updateData.title = title;
      }
      await supabase
        .from("mentor_conversations")
        .update(updateData)
        .eq("id", conversationId);
    } else {
      const { data } = await supabase
        .from("mentor_conversations")
        .insert({ user_id: userId, messages: msgs as unknown as Record<string, unknown>[], ...(title ? { title } : {}) })
        .select("id")
        .single();
      if (data) setConversationId(data.id);
    }
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || streaming) return;

    setInput("");
    setError(null);

    const primaryProvider = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
    let provider: AIProvider | null = primaryProvider;
    if (!provider || !hasApiKey(provider)) {
      for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
        if (hasApiKey(p)) { provider = p; break; }
      }
    }
    if (!provider) {
      setError("No API key configured. Add one in Settings.");
      return;
    }

    // On-demand: if user mentions "Day N", fetch that session's full details
    let extraContext: string | undefined;
    const dayRef = detectDayReference(text);
    if (dayRef) {
      const summary = getSessionSummary(dayRef);
      if (summary) extraContext = summary;
    }

    const userMsg: ChatMsg = { role: "user", content: text };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);

    const apiMessages: AIMessage[] = updatedMessages
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    // Adaptive maxTokens — only reduce for truly simple standalone questions (not follow-ups)
    const lower = text.toLowerCase();
    const isFollowUp = messages.length > 0;
    const maxTokens = (lower.includes("explain in detail") || lower.includes("go deeper") || lower.includes("tell me more") || lower.includes("elaborate") || lower.includes("step by step") || lower.includes("detailed"))
      ? 2000
      : (text.length < 20 && !isFollowUp) ? 800
      : 1500;

    setStreaming(true);
    setThinking(true);
    hapticSend();
    let assistantText = "";
    let firstTokenReceived = false;
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    abortRef.current = new AbortController();

    await streamAI({
      provider,
      model: getModelForTask(provider, "mentor_chat"),
      messages: apiMessages,
      systemPrompt: buildSystemPrompt(extraContext),
      maxTokens,
      signal: abortRef.current.signal,
      onToken(token) {
        if (!firstTokenReceived) {
          firstTokenReceived = true;
          setThinking(false);
        }
        assistantText += token;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: assistantText };
          return updated;
        });
      },
      onDone() {
        setStreaming(false);
        setThinking(false);
        hapticReceive();
        saveConversation([...updatedMessages, { role: "assistant", content: assistantText }]);
      },
      onError(err) {
        setStreaming(false);
        setThinking(false);
        hapticError();
        setError(err.message);
        setMessages((prev) => prev.slice(0, -1));
      },
    });
  }

  function handleStop() {
    abortRef.current?.abort();
    setStreaming(false);
    setThinking(false);
  }

  async function handleNewConversation() {
    setMessages([]);
    setConversationId(null);
    setShowHistory(false);
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("mentor_conversations")
      .insert({ user_id: userId, messages: [] })
      .select("id, updated_at, messages, title")
      .single();
    if (data) {
      setConversationId(data.id);
      setRecentConversations(prev => [data as ConversationMeta, ...prev]);
    }
  }

  function loadConversation(conv: ConversationMeta) {
    setConversationId(conv.id);
    setMessages(Array.isArray(conv.messages) ? conv.messages : []);
    setShowHistory(false);
  }

  function getConversationPreview(conv: ConversationMeta): string {
    if (conv.title) return conv.title;
    const msgs = Array.isArray(conv.messages) ? conv.messages : [];
    const firstUser = msgs.find((m) => m.role === "user");
    if (!firstUser) return "Empty conversation";
    return firstUser.content.length > 60 ? firstUser.content.slice(0, 60) + "..." : firstUser.content;
  }

  /** Generate a short title from the first user message */
  function generateTitle(text: string): string {
    // Remove filler words and take first 5 meaningful words
    const cleaned = text.replace(/^(hey|hi|hello|can you|please|i want to|tell me|explain)\s*/i, "");
    const words = cleaned.split(/\s+/).slice(0, 6);
    let title = words.join(" ");
    if (title.length > 50) title = title.slice(0, 47) + "...";
    return title.charAt(0).toUpperCase() + title.slice(1);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Smart context-aware suggested questions
  const suggestions: string[] = [];
  const lastSessionDate = allSessions.length > 0 ? allSessions[allSessions.length - 1].session_date : null;
  const daysSinceActivity = lastSessionDate
    ? Math.floor((Date.now() - new Date(lastSessionDate).getTime()) / 86400000)
    : 0;

  // Time-based suggestion
  if (daysSinceActivity >= 3 && allSessions.length > 0) {
    suggestions.push("It's been a few days — give me a quick recap of what I've learned");
  }

  if (allSessions.length > 0) {
    const lastSession = allSessions[allSessions.length - 1];
    try {
      const s = normalizeSession(lastSession.lesson_content as DailySession);
      suggestions.push(`Explain "${s.lesson.title}" in more detail`);
      // Quiz gap detection
      const answers = lastSession.quiz_responses && "answers" in lastSession.quiz_responses
        ? (lastSession.quiz_responses.answers as { correct: boolean }[])
        : [];
      const wrongCount = answers.filter(a => !a.correct).length;
      if (wrongCount > 0) {
        suggestions.push(`I struggled with the quiz in Day ${allSessions.length} — help me understand what I missed`);
      }
    } catch { /* ignore */ }
  }

  // Phase transition suggestion
  if (phase === "foundations" && allSessions.length >= 6) {
    suggestions.push("I'm about to move into role-specific AI — what should I expect?");
  } else if (phase === "role_specific" && allSessions.length >= 12) {
    suggestions.push("I'm moving to hands-on practice soon — what projects should I prepare for?");
  }

  // Goal-based suggestion
  if (profileData?.goals?.length && profileData.goals[0]) {
    suggestions.push(`How does AI help with "${profileData.goals[0]}"?`);
  }

  // Tool-specific suggestion
  if (profileData?.tools_used?.length && !profileData.tools_used.includes("None yet")) {
    suggestions.push(`Show me an advanced tip for ${profileData.tools_used[0]}`);
  }

  // Fallback
  if (allSessions.length >= 3) {
    suggestions.push(`Summarize my progress across ${allSessions.length} sessions`);
  }
  suggestions.push("What should I learn next based on my progress?");
  if (todaySession) {
    suggestions.push(`How can I apply "${todaySession.lesson?.title}" at work today?`);
  }

  const suggestedQuestions = suggestions.slice(0, 4);

  return (
    <div className="flex h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-2rem)] flex-col px-3 py-3 sm:p-4 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4 border-b max-md:flex-col max-md:items-start max-md:gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold">AI Mentor</h1>
          <span className="text-xs text-muted-foreground">{allSessions.length} sessions loaded</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1 text-xs">
            <Target className="h-3 w-3" /> {score}
          </Badge>
          <Badge variant="outline" className="gap-1 text-xs">
            <Flame className="h-3 w-3 text-orange-500" /> {streak}
          </Badge>
          {recentConversations.length >= 1 && (
            <Button variant="outline" size="sm" onClick={() => setShowHistory((v) => !v)} className={showHistory ? "bg-muted" : ""}>
              <History className="mr-1 h-3 w-3" /> History
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleNewConversation}>
            <Plus className="mr-1 h-3 w-3" /> New
          </Button>
        </div>
      </div>

      {/* Conversation history panel */}
      {showHistory && (
        <div className="border-b py-2 space-y-1 max-h-48 overflow-y-auto">
          {recentConversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              onClick={() => loadConversation(conv)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors hover:bg-muted ${
                conv.id === conversationId ? "bg-muted font-medium" : "text-muted-foreground"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{getConversationPreview(conv)}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {new Date(conv.updated_at).toLocaleDateString()}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground" />
            <div>
              {allSessions.length === 0 ? (
                <>
                  <p className="font-medium">Welcome! I&apos;m your AI learning mentor.</p>
                  <p className="text-sm text-muted-foreground">
                    I&apos;ll get smarter about you with every session. Ask me anything about AI — no question is too basic.
                  </p>
                </>
              ) : daysSinceActivity >= 3 ? (
                <>
                  <p className="font-medium">Good to see you back!</p>
                  <p className="text-sm text-muted-foreground">
                    It&apos;s been {daysSinceActivity} days. Your readiness score is at {score}. Want a quick recap?
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium">
                    {streak > 1 ? `You're on a ${streak}-day streak!` : "Welcome back!"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {allSessions.length} sessions loaded. Ask about any Day, quiz, lesson, or exercise.
                  </p>
                </>
              )}
            </div>
            <div className="grid gap-2 w-full max-w-md">
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => { setInput(q); textareaRef.current?.focus(); }}
                  className="rounded-lg border border-border p-2.5 text-left text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => {
            const isLast = i === messages.length - 1 && msg.role === "assistant";
            return (
              <ChatMessage
                key={i}
                role={msg.role}
                content={msg.content}
                isStreaming={streaming && isLast}
                isThinking={thinking && isLast}
                isLastAssistant={isLast && !streaming}
                onFollowUp={(text) => { setInput(text); textareaRef.current?.focus(); }}
              />
            );
          })
        )}
      </div>

      {error && (
        <div className="mx-2 mb-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-center">
          <p className="text-sm font-medium">Something went wrong</p>
          <p className="text-xs text-muted-foreground mt-1">{error}</p>
          <Button size="sm" variant="outline" onClick={() => { setError(null); textareaRef.current?.focus(); }} className="mt-2 gap-1">
            <RotateCcw className="h-3 w-3" /> Try Again
          </Button>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 pt-4 border-t">
        <Textarea
          ref={textareaRef}
          placeholder="Ask about any session, quiz, or lesson..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          className="min-h-[44px] max-h-[120px] resize-none"
          rows={1}
          aria-label="Message input"
        />
        {streaming ? (
          <Button onClick={handleStop} variant="outline" className="shrink-0" aria-label="Stop generation">
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={handleSend} disabled={!input.trim()} className="shrink-0" aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
