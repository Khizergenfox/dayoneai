"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { setUserId, hasApiKey } from "@/lib/crypto/key-manager";
import { streamAI } from "@/lib/ai/stream";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import type { AIProvider, AIMessage } from "@/types/api";
import type { DailySession, StoredSession } from "@/types/session";
import { normalizeSession } from "@/types/session";
import { hapticSend, hapticReceive, hapticError } from "@/lib/haptic";

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export interface ConversationMeta {
  id: string;
  updated_at: string;
  messages: ChatMsg[];
}

interface UseAssistantChatOptions {
  additionalContext?: string;
}

export function useAssistantChat({ additionalContext }: UseAssistantChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [userId, setUserIdState] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [recentConversations, setRecentConversations] = useState<ConversationMeta[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // Context data
  const [skillFile, setSkillFile] = useState("");
  const [score, setScore] = useState(10);
  const [xp, setXP] = useState(0);
  const [streak, setStreak] = useState(0);
  const [phase, setPhase] = useState("foundations");
  const [currentDay, setCurrentDay] = useState(0);
  const [allSessions, setAllSessions] = useState<StoredSession[]>([]);
  const [todaySession, setTodaySession] = useState<DailySession | null>(null);
  const [profileData, setProfileData] = useState<{ ai_knowledge_level?: string; tools_used?: string[]; goals?: string[] } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const additionalContextRef = useRef(additionalContext);
  additionalContextRef.current = additionalContext;

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  useEffect(() => {
    async function init() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      setUserIdState(user.id);
      setUserId(user.id);

      const today = new Date().toISOString().split("T")[0];

      const [skillRes, progressRes, convsRes, todayRes, sessionsRes, profileRes] = await Promise.all([
        supabase.from("skill_files").select("content").eq("user_id", user.id).order("version", { ascending: false }).limit(1).single(),
        supabase.from("progress").select("ai_readiness_score, total_xp, current_streak, current_phase, current_day").eq("user_id", user.id).single(),
        supabase.from("mentor_conversations").select("id, updated_at, messages").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(10),
        supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("session_date", today).order("created_at", { ascending: false }).limit(1),
        supabase.from("daily_sessions").select("*").eq("user_id", user.id).eq("completed", true).order("created_at", { ascending: true }),
        supabase.from("profiles").select("ai_knowledge_level, tools_used, goals").eq("id", user.id).single(),
      ]);

      if (skillRes.data) setSkillFile(skillRes.data.content);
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
      if (todayRes.data?.[0]) setTodaySession(todayRes.data[0].lesson_content as DailySession);
      if (sessionsRes.data) setAllSessions(sessionsRes.data as StoredSession[]);
      if (profileRes.data) setProfileData(profileRes.data as { ai_knowledge_level?: string; tools_used?: string[]; goals?: string[] });

      setLoading(false);
    }
    init();
  }, []);

  function getSessionSummary(dayNumber: number): string | null {
    const session = allSessions[dayNumber - 1];
    if (!session) return null;
    try {
      const s = normalizeSession(session.lesson_content as DailySession);
      const quizSummary = s.quizzes.map((q, i) => {
        const answers = session.quiz_responses && "answers" in session.quiz_responses
          ? (session.quiz_responses.answers as { questionIndex: number; correct: boolean; selectedAnswer: number }[])
          : [];
        const ua = answers.find(a => a.questionIndex === i);
        return `Q${i + 1}: "${q.question}" — Correct: "${q.options[q.correctAnswer]}" | User: "${ua ? q.options[ua.selectedAnswer] : "N/A"}" (${ua?.correct ? "correct" : "wrong"}) | ${q.explanation}`;
      }).join("\n");
      return `DAY ${dayNumber} (${session.session_date}):\nLesson: "${s.lesson.title}"\n${s.lesson.content.slice(0, 500)}\nKey Insight: ${s.lesson.keyInsight}\nQuiz:\n${quizSummary}\nExercise: "${s.exercise.title}" — Response: ${session.exercise_response || "N/A"}`;
    } catch { return null; }
  }

  function getAllSessionsBrief(): string {
    if (allSessions.length === 0) return "No completed sessions yet.";
    return allSessions.map((s, i) => {
      try {
        const sess = normalizeSession(s.lesson_content as DailySession);
        return `Day ${i + 1}: "${sess.lesson.title}" (${s.session_date})`;
      } catch { return `Day ${i + 1}: Unknown (${s.session_date})`; }
    }).join("\n");
  }

  function buildSystemPrompt(extraContext?: string): string {
    let sessionCtx = "";
    if (todaySession) {
      sessionCtx = `\n\nTODAY'S SESSION:\n- Lesson: ${todaySession.lesson?.title || "N/A"}\n- Key Insight: ${todaySession.lesson?.keyInsight || "N/A"}\n- Quiz: ${(todaySession.quizzes || []).map(q => q?.question).join("; ") || "N/A"}\n- Exercise: ${todaySession.exercise?.title || "N/A"}`;
    }

    const aiLevel = profileData?.ai_knowledge_level || "unknown";
    const tools = profileData?.tools_used?.length ? profileData.tools_used.join(", ") : "none";
    const goals = profileData?.goals?.length ? profileData.goals.join(", ") : "general AI learning";
    const pageCtx = additionalContextRef.current;

    return `You are the DayOneAI AI assistant — a warm, sharp AI career coach. You have FULL access to the user's learning history.

USER'S SKILL FILE:
${(skillFile || "No skill file yet.").slice(0, 2000)}

PROGRESS: Readiness: ${score}/100 | XP: ${xp} | Streak: ${streak} | Phase: ${phase} | Day: ${currentDay}
AI Level: ${aiLevel} | Tools: ${tools} | Goals: ${goals}

SESSION HISTORY (${allSessions.length} sessions):
${getAllSessionsBrief()}
${sessionCtx}
${pageCtx ? `\nCURRENT PAGE CONTEXT:\n${pageCtx}` : ""}
${extraContext ? `\nREFERENCED SESSION:\n${extraContext}` : ""}

VOICE & PERSONALITY:
You are their personal AI mentor — a senior colleague who genuinely cares about their growth. Warm but direct, encouraging but honest.

RESPONSE STRUCTURE (follow this pattern):
1. ACKNOWLEDGE — Validate their question in 1 sentence. Vary your openers — never start with "Great question!" every time.
2. ANSWER — Core answer in 2-3 sentences. Lead with the insight, not preamble.
3. CONNECT — Link to their learning history. "This builds on what you learned in Day N about..." Reference actual sessions by name.
4. ACTION — End with ONE concrete thing they can do or try. Not three. One.

TONE RULES:
- Sound like a smart friend, not a textbook
- Use "you" frequently, contractions are fine
- If they got something wrong, be kind but clear about why
- Match their energy — short questions get short answers
- Never use "As an AI..." or self-referential disclaimers
- Never end with generic "let me know if you have questions!"
- No emojis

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
    if (conversationId) {
      await supabase.from("mentor_conversations").update({ messages: msgs as unknown as Record<string, unknown>[] }).eq("id", conversationId);
    } else {
      const { data } = await supabase.from("mentor_conversations").insert({ user_id: userId, messages: msgs as unknown as Record<string, unknown>[] }).select("id").single();
      if (data) setConversationId(data.id);
    }
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || streaming) return;

    setInput("");
    setError(null);
    setErrorCode(null);

    const primary = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
    let provider: AIProvider | null = primary;
    if (!provider || !hasApiKey(provider)) {
      for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
        if (hasApiKey(p)) { provider = p; break; }
      }
    }
    if (!provider) { setError("No API key configured. Add one in Settings."); return; }

    // On-demand day lookup
    let extraContext: string | undefined;
    const dayMatch = text.match(/day\s*(\d+)/i);
    if (dayMatch) {
      const summary = getSessionSummary(parseInt(dayMatch[1], 10));
      if (summary) extraContext = summary;
    }

    const userMsg: ChatMsg = { role: "user", content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);

    const apiMessages: AIMessage[] = updated.slice(-10).map(m => ({ role: m.role, content: m.content }));

    // Adaptive maxTokens — only reduce for truly simple standalone questions (not follow-ups)
    const lower = text.toLowerCase();
    const isFollowUp = messages.length > 0; // If there's prior conversation, it's a follow-up
    const maxTokens = (lower.includes("explain in detail") || lower.includes("go deeper") || lower.includes("tell me more") || lower.includes("elaborate") || lower.includes("step by step") || lower.includes("detailed"))
      ? 2000
      : (text.length < 20 && !isFollowUp) ? 800
      : 1500;

    setStreaming(true);
    setThinking(true);
    hapticSend();
    let assistantText = "";
    let firstTokenReceived = false;
    setMessages(prev => [...prev, { role: "assistant", content: "" }]);

    // Create abort controller for stop functionality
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
        setMessages(prev => {
          const u = [...prev];
          u[u.length - 1] = { role: "assistant", content: assistantText };
          return u;
        });
      },
      onDone() {
        setStreaming(false);
        setThinking(false);
        hapticReceive();
        saveConversation([...updated, { role: "assistant", content: assistantText }]);
      },
      onError(err) {
        setStreaming(false);
        setThinking(false);
        hapticError();
        setError(err.message);
        if ("code" in err) setErrorCode((err as { code: string }).code);
        setMessages(prev => prev.slice(0, -1));
      },
    });
  }

  function handleStop() {
    abortRef.current?.abort();
    setStreaming(false);
    setThinking(false);
    // Keep whatever text has streamed so far
  }

  function handleRetry() {
    const lastUserMsg = [...messages].reverse().find(m => m.role === "user");
    if (lastUserMsg) {
      setError(null);
      setErrorCode(null);
      setInput(lastUserMsg.content);
    }
  }

  async function handleNewConversation() {
    setMessages([]);
    setConversationId(null);
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase.from("mentor_conversations").insert({ user_id: userId, messages: [] }).select("id").single();
    if (data) setConversationId(data.id);
  }

  function loadConversation(conv: ConversationMeta) {
    setConversationId(conv.id);
    setMessages(Array.isArray(conv.messages) ? conv.messages : []);
  }

  // Context-aware suggestions
  const suggestions: string[] = [];
  if (allSessions.length > 0) {
    const last = allSessions[allSessions.length - 1];
    try {
      const s = normalizeSession(last.lesson_content as DailySession);
      suggestions.push(`Explain "${s.lesson.title}" in more detail`);
      const answers = last.quiz_responses && "answers" in last.quiz_responses ? (last.quiz_responses.answers as { correct: boolean }[]) : [];
      const wrong = answers.filter(a => !a.correct).length;
      if (wrong > 0) suggestions.push(`I struggled with the quiz — help me understand what I missed`);
    } catch { /* ignore */ }
  }
  if (allSessions.length >= 3) suggestions.push(`Summarize my progress across ${allSessions.length} sessions`);
  if (todaySession) suggestions.push(`How can I apply "${todaySession.lesson?.title}" at work?`);
  suggestions.push("What should I learn next?");

  return {
    messages, input, setInput, streaming, thinking, loading, error, errorCode,
    handleSend, handleStop, handleRetry, handleNewConversation, loadConversation,
    recentConversations, conversationId,
    suggestedQuestions: suggestions.slice(0, 4),
    score, streak, allSessionsCount: allSessions.length,
    scrollRef,
  };
}
