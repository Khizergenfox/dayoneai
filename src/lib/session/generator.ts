import { callAI } from "@/lib/ai/client";
import { getKnowledgeBase } from "@/lib/knowledge-base";
import type { AIProvider } from "@/types/api";
import type { UserProfile, UserProgress } from "@/types/profile";
import type { DailySession } from "@/types/session";

/**
 * Extract JSON from AI response text. Handles:
 * - Raw JSON
 * - ```json ... ``` code fences
 * - Text before/after JSON ("Here's your session: {...}")
 * - Truncated JSON (attempts to close braces)
 */
function extractJSON(text: string): unknown {
  const trimmed = text.trim();

  // 1. Try parsing the whole thing as-is
  try { return JSON.parse(trimmed); } catch { /* continue */ }

  // 2. Strip markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (fenceMatch) {
    try { return JSON.parse(fenceMatch[1].trim()); } catch { /* continue */ }
  }

  // 3. Find the first { and last } — extract the JSON object
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const jsonStr = trimmed.slice(firstBrace, lastBrace + 1);
    try { return JSON.parse(jsonStr); } catch { /* continue */ }
  }

  // 4. JSON was likely truncated (hit maxTokens). Try to close it.
  // Handles three truncation modes:
  //   (a) cut between fields: just need to close braces
  //   (b) cut after a key but before value: drop the dangling key, close braces
  //   (c) cut INSIDE a string value: close the string, drop the dangling key,
  //       close braces. This is the most common case when maxTokens fires
  //       mid-content.
  if (firstBrace !== -1) {
    let partial = trimmed.slice(firstBrace);
    // Count unclosed braces/brackets, tracking string state
    let braces = 0, brackets = 0, inString = false, escape = false;
    for (const ch of partial) {
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (ch === "{") braces++;
      if (ch === "}") braces--;
      if (ch === "[") brackets++;
      if (ch === "]") brackets--;
    }
    // (c) Truncation INSIDE a string: close the string first, then drop the
    // entire key-value pair containing it (it's incomplete data).
    if (inString) {
      partial += '"';
      // Strip the dangling key:value pair we just terminated
      partial = partial.replace(/,?\s*"[^"]*":\s*"[^"]*"$/, "");
    }
    // Remove any trailing comma or incomplete value
    partial = partial.replace(/,\s*$/, "");
    // (b) Drop incomplete key-value pair at end
    partial = partial.replace(/,?\s*"[^"]*":\s*"[^"]*$/, "");
    partial = partial.replace(/,?\s*"[^"]*":\s*$/, "");
    // Close open brackets/braces
    while (brackets > 0) { partial += "]"; brackets--; }
    while (braces > 0) { partial += "}"; braces--; }
    try { return JSON.parse(partial); } catch { /* give up */ }
  }

  throw new Error(`AI response is not valid JSON. First 200 chars: ${trimmed.slice(0, 200)}`);
}

/**
 * Validate that a parsed object has the minimum required session fields.
 */
function validateSession(data: unknown): DailySession {
  const obj = data as Record<string, unknown>;

  // greeting and lesson are critical; exercise and mythBuster get fallbacks
  if (!obj.greeting || !obj.lesson) {
    const missing = ["greeting", "lesson"].filter(k => !obj[k]);
    throw new Error(`AI response missing critical fields: ${missing.join(", ")}`);
  }

  const session = obj as unknown as DailySession;

  // Fallback mythBuster — handle both new format and legacy newsItem
  if (!session.mythBuster) {
    console.warn("[DayOneAI] mythBuster missing from AI response. Keys received:", Object.keys(obj));
    if ((obj as Record<string, unknown>).newsItem) {
      const news = (obj as Record<string, unknown>).newsItem as { title?: string; summary?: string; whyItMatters?: string };
      session.mythBuster = {
        myth: news.title || "AI will replace your job",
        reality: news.summary || "AI augments roles rather than replacing them.",
        impact: news.whyItMatters || "Understanding AI makes you more valuable.",
        confidence: "Your willingness to learn puts you ahead of most professionals.",
      };
    } else {
      session.mythBuster = {
        myth: "AI will make your job obsolete",
        reality: "Research shows AI augments human roles rather than replacing them. Most roles see 10-30% of tasks automated, while new AI-adjacent responsibilities emerge.",
        impact: "Understanding AI makes you more valuable to your organization.",
        confidence: "You're already ahead by investing in AI literacy.",
      };
    }
  }

  // Fallback exercise if missing
  if (!session.exercise) {
    session.exercise = {
      title: "Reflect on Today's Lesson",
      instructions: "Write a brief summary of what you learned and how you'd apply it at work.",
      steps: ["Step 1: Review the key insight from today's lesson", "Step 2: Write 2-3 sentences on how it applies to your role"],
      promptTemplate: "Summarize what I learned about [today's topic] and suggest 3 ways I can apply it at work this week. Keep it practical and specific to my role.",
      estimatedMinutes: 3,
    };
  }

  // Ensure exercise has a promptTemplate — generate smart fallback if AI omitted it
  if (session.exercise && !session.exercise.promptTemplate) {
    console.warn("[DayOneAI] exercise.promptTemplate missing from AI response");
    session.exercise.promptTemplate = `You are an AI assistant helping a professional. ${session.exercise.instructions} Provide a structured, actionable response with specific examples.`;
  }

  // Normalize quizzes
  if (!session.quizzes || !Array.isArray(session.quizzes) || session.quizzes.length === 0) {
    if (session.quiz) {
      session.quizzes = [session.quiz];
    } else if (Array.isArray(obj.quizzes)) {
      session.quizzes = obj.quizzes as DailySession["quizzes"];
    } else {
      session.quizzes = [];
    }
  }

  // High #8: Validate quiz structure — clamp correctAnswer within bounds
  session.quizzes = session.quizzes.map(q => ({
    ...q,
    options: Array.isArray(q.options) && q.options.length >= 2 ? q.options : ["True", "False"],
    correctAnswer: typeof q.correctAnswer === "number" && q.correctAnswer >= 0 && q.correctAnswer < (q.options?.length ?? 2)
      ? q.correctAnswer
      : 0,
    explanation: q.explanation || "",
  }));

  // Ensure lesson has meaningful content
  if (typeof session.lesson.content !== "string" || session.lesson.content.length < 20) {
    session.lesson.content = session.lesson.content || "Content is being generated. Please try generating a new session.";
  }

  return session;
}

const SYSTEM_PROMPT = `You are DayOneAI, a sharp AI career coach. Generate a personalized daily learning session.

TONE: Like a smart friend. "Hey [name]..." — warm, direct, zero fluff.

FORMAT RULES (CRITICAL — follow ALL of these):
- Lesson should be 300-400 words. Rich, visual, scannable.
- Use ### headers to organize sections clearly.
- You MUST include at least one > **Key Point:** callout block in every lesson.
- You MUST include at least one markdown comparison table in the lesson.
- Use > **Tip:** for practical advice and > **Warning:** for gotchas.
- Use bullet points for lists. NO long paragraphs.
- Do NOT include YouTube links.
- Quiz questions must be scenario-based, not definitions. Mix multiple-choice, true/false (2 options), and applied questions.
- Exercise MUST include: numbered steps AND a "promptTemplate" field containing a complete, ready-to-paste AI prompt (3-6 sentences with ROLE, OBJECTIVE, LEVEL, EXPECTATION, and SCOPE). The promptTemplate is the most important part — users copy it directly into ChatGPT/Claude.

MERMAID DIAGRAM RULES (only use when explaining processes/workflows):
- Use ONLY "flowchart TD" or "flowchart LR".
- Node IDs must be simple: A, B, C or camelCase like nodeOne.
- NEVER use "end" (lowercase) as a node ID — use "finish" or "done" instead.
- NEVER put backticks, quotes, or special characters inside node labels.
- Node labels: plain text only (letters, numbers, spaces, hyphens).
- Maximum 6 nodes. Keep it simple.
- Example of VALID mermaid:
\`\`\`mermaid
flowchart LR
  A[Input Data] --> B[AI Model]
  B --> C{Good Result?}
  C -->|Yes| D[Deploy]
  C -->|No| E[Retrain]
\`\`\`

ALL fields below are REQUIRED — do NOT omit any field. You MUST respond with valid JSON (no markdown code fences, just raw JSON):
{
  "greeting": "short personalized greeting using name — reference what they learned last time if context is given",
  "lesson": {
    "title": "concise title",
    "content": "300-400 words of rich markdown with headers, callouts, tables or mermaid diagrams",
    "keyInsight": "one sentence takeaway",
    "difficulty": "beginner|intermediate|advanced"
  },
  "quizzes": [
    {
      "question": "scenario-based question",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": 0,
      "explanation": "brief why"
    }
  ],
  "mythBuster": {
    "myth": "A common AI myth relevant to their role/industry (stated as a belief people hold)",
    "reality": "2-3 sentences debunking the myth with specific facts and data",
    "impact": "One sentence explaining what this means for their specific role",
    "confidence": "One-liner encouragement that builds their confidence about AI"
  },
  "exercise": {
    "title": "exercise title",
    "instructions": "one sentence overview",
    "steps": ["Step 1: ...", "Step 2: ...", "Step 3: ..."],
    "promptTemplate": "REQUIRED: A complete, multi-sentence AI prompt (3-6 sentences) the user can paste directly into ChatGPT/Claude. Include ROLE, OBJECTIVE, context, and expected output format. This is NOT optional.",
    "estimatedMinutes": 5
  }
}`;

function getExperienceContext(level: string, aiLevel: string | null, toolsUsed: string[]): string {
  const toolsNote = toolsUsed.length > 0 && !toolsUsed.includes("None yet")
    ? `\nTOOLS THEY ALREADY USE: ${toolsUsed.join(", ")}. Reference these in exercises — say "Open ${toolsUsed[0]} and try..." instead of generic instructions. Don't teach basics of tools they already use.`
    : "";

  const aiNote = aiLevel === "power_user"
    ? "\nAI PROFICIENCY: POWER USER — skip all AI basics. Jump straight to advanced techniques, automation, API usage, and building workflows."
    : aiLevel === "regular"
    ? "\nAI PROFICIENCY: REGULAR USER — they know the basics. Focus on intermediate techniques, prompt engineering, and workflow integration."
    : aiLevel === "experimenter"
    ? "\nAI PROFICIENCY: EXPERIMENTER — they've tried AI casually. Bridge from basic usage to practical daily applications."
    : "\nAI PROFICIENCY: BEGINNER — start with fundamentals. Explain what AI tools do and how to use them step by step.";

  const roleContext = (() => {
    switch (level) {
      case "lead":
        return `EXPERIENCE LEVEL: LEADERSHIP / EXECUTIVE
- Focus: AI governance, organizational strategy, ROI frameworks, vendor evaluation, team enablement
- Quiz style: Strategic decisions ("The board asks you to present an AI roadmap...")
- Exercise: Executive-level deliverables (business cases, board decks, AI policies)
- Treat them as a decision-maker, not a practitioner.`;
      case "senior":
        return `EXPERIENCE LEVEL: SENIOR (7+ years)
- NO basics or definitions. They know this.
- Focus: Leadership strategy, ROI, org-level AI transformation, vendor evaluation
- Quiz style: Scenario-based ("A VP asks you to justify AI investment...")
- Exercise: Strategic deliverables (business cases, frameworks, roadmaps)
- Treat them as a peer, not a student.`;
      case "mid":
        return `EXPERIENCE LEVEL: MID (3-6 years)
- Skip intro concepts. They have working knowledge.
- Focus: Practical tool applications, team workflows, cross-functional AI adoption
- Quiz style: Applied scenarios ("Your team needs to choose between...")
- Exercise: Hands-on tasks with real tools and templates`;
      default:
        return `EXPERIENCE LEVEL: EARLY CAREER (0-2 years)
- Build from fundamentals but keep it practical, not academic.
- Focus: Core concepts, getting started, concrete examples
- Quiz style: Concept checks with clear explanations
- Exercise: Guided exploration with specific tools`;
    }
  })();

  return roleContext + aiNote + toolsNote;
}

function getQuizCount(phase: string, history: { reason: string }[]): number {
  const base: Record<string, number> = {
    foundations: 2,
    role_specific: 3,
    hands_on: 4,
    stay_current: 3,
  };
  let count = base[phase] ?? 2;

  // Check last quiz performance from score history
  const lastQuizEvent = [...history].reverse().find(e =>
    e.reason?.toLowerCase().includes("quiz")
  );
  if (lastQuizEvent) {
    const reason = lastQuizEvent.reason.toLowerCase();
    if (reason.includes("all") || reason.includes("perfect")) {
      count = Math.min(count + 1, 5); // boost for perfect score
    } else if (reason.includes("no quiz") || reason.includes("0")) {
      count = Math.max(count - 1, 2); // ease off
    }
  }

  return count;
}

function getLastSessionTopic(history: { reason: string }[]): string | null {
  const last = [...history].reverse().find(e =>
    e.reason?.includes("completing session")
  );
  return last?.reason ?? null;
}

/** Past session summary for rich context */
export interface PastSessionSummary {
  dayNumber: number;
  title: string;
  quizScore: string;
  quizPercent: number;
  exerciseStatus: string;
  phase: string;
  mythTitle?: string;
}

/** Build performance analysis from past sessions */
function buildPerformanceContext(sessions: PastSessionSummary[]): string {
  if (sessions.length === 0) return "";

  const recent = sessions.slice(-3);
  const recentBlock = recent.map(s =>
    `- Day ${s.dayNumber}: "${s.title}" | Quiz: ${s.quizScore} | Exercise: ${s.exerciseStatus}`
  ).join("\n");

  const struggled = sessions.filter(s => s.quizPercent >= 0 && s.quizPercent < 50);
  const struggleBlock = struggled.length > 0
    ? `\nSTRUGGLED TOPICS (reinforce these concepts when relevant):\n${struggled.map(s => `- "${s.title}" (quiz: ${s.quizScore})`).join("\n")}`
    : "";

  const scored = sessions.filter(s => s.quizPercent >= 0);
  const avgQuiz = scored.length > 0
    ? Math.round(scored.reduce((sum, s) => sum + s.quizPercent, 0) / scored.length)
    : -1;
  const avgBlock = avgQuiz >= 0
    ? `\nOVERALL QUIZ AVERAGE: ${avgQuiz}%${avgQuiz < 50 ? " — User is struggling. Use simpler language, more examples." : avgQuiz > 85 ? " — User is excelling. Increase complexity." : ""}`
    : "";

  return `\nRECENT PERFORMANCE:\n${recentBlock}${struggleBlock}${avgBlock}`;
}

/** Extract curriculum from skill file and determine today's topic */
function getCurriculumDirective(skillFile: string, dayNumber: number): string {
  const match = skillFile.match(/## Curriculum\n([\s\S]*?)(?=\n## |\n---|\s*$)/);
  if (!match) return ""; // No curriculum found — AI improvises (legacy)

  const lines = match[1]
    .split("\n")
    .filter(l => /^\d+\./.test(l.trim()))
    .map(l => l.trim());

  if (lines.length === 0) return "";

  const topicIndex = Math.min(dayNumber - 1, lines.length - 1);
  const todaysTopic = lines[topicIndex];

  const curriculumBlock = lines.map((line, i) => {
    const isToday = i === topicIndex;
    const isDone = i < topicIndex;
    const marker = isToday ? " <<< TODAY'S TOPIC" : isDone ? " [done]" : "";
    return `${line}${marker}`;
  }).join("\n");

  return `\nCURRICULUM (teach the topic marked "TODAY'S TOPIC"):\n${curriculumBlock}\n\nTODAY'S ASSIGNED TOPIC: ${todaysTopic}\nTeach THIS topic. Connect it to previous completed topics. Do NOT skip ahead or repeat.`;
}

/** Sanitize user input before embedding in AI prompts */
function sanitize(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/[\r\n]+/g, " ")
    .replace(/[^\x20-\x7E\u00A0-\uFFFF]/g, "")
    .trim()
    .slice(0, 200);
}

export async function generateDailySession(
  skillFile: string,
  progress: UserProgress,
  profile: UserProfile,
  provider: AIProvider,
  model: string,
  pastSessions: PastSessionSummary[] = []
): Promise<DailySession> {
  const dayNumber = progress.current_day + 1;
  const phase = progress.current_phase;
  const today = new Date().toISOString().split("T")[0];
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().toLocaleString("en-US", { month: "long" });
  const scoreHistory = Array.isArray(progress.score_history) ? progress.score_history : [];
  const quizCount = getQuizCount(phase, scoreHistory);

  const phaseDescription =
    phase === "foundations"
      ? "AI Foundations — core concepts and how AI works"
      : phase === "role_specific"
      ? "Role-Specific AI — tools and applications for their role"
      : phase === "hands_on"
      ? "Hands-On Practice — real tool usage and projects"
      : "Stay Current — latest developments and advanced topics";

  const experienceContext = getExperienceContext(
    profile.experience_level || "early",
    profile.ai_knowledge_level ?? null,
    profile.tools_used ?? []
  );

  // Build rich context blocks
  const curriculumDirective = getCurriculumDirective(skillFile, dayNumber);
  const performanceContext = buildPerformanceContext(pastSessions);

  const pastTopicBlock = pastSessions.length > 0
    ? `\nCOMPLETED SESSIONS:\n${pastSessions.map(s =>
        `- Day ${s.dayNumber}: "${s.title}" | Quiz: ${s.quizScore} | Exercise: ${s.exerciseStatus}`
      ).join("\n")}`
    : "";

  // Build past myths list for dedup
  const pastMyths = pastSessions
    .map(s => s.mythTitle)
    .filter((m): m is string => !!m);
  const pastMythBlock = pastMyths.length > 0
    ? `\nPAST MYTHS (DO NOT repeat any of these — pick a DIFFERENT myth):\n${pastMyths.map(m => `- "${m}"`).join("\n")}`
    : "";

  // Smart greeting based on last session performance
  const lastSession = pastSessions.length > 0 ? pastSessions[pastSessions.length - 1] : null;
  const greetingDirective = lastSession
    ? `Last session: "${lastSession.title}" (Quiz: ${lastSession.quizScore}). ${
        lastSession.quizPercent >= 0 && lastSession.quizPercent < 50
          ? 'They struggled — warmly acknowledge it: "Let\'s reinforce some of those ideas while exploring..."'
          : lastSession.quizPercent >= 80
          ? 'They did great — reference their success: "Building on that solid foundation..."'
          : 'Reference what they learned and connect to today.'
      }`
    : "Welcome them warmly to their learning journey.";

  const userPrompt = `Generate today's session.

TODAY'S DATE: ${today} (${currentMonth} ${currentYear})

USER:
- Name: ${sanitize(profile.display_name) || "there"}
- Role: ${sanitize(profile.role)}
- Industry: ${sanitize(profile.industry)}
- Specialization: ${sanitize(profile.role_specialization) || "General"}
- Day: ${dayNumber} | Phase: ${phase} (${phaseDescription})
- Readiness: ${progress.ai_readiness_score}/100 | XP: ${progress.total_xp ?? 0} | Streak: ${progress.current_streak} days
- Sessions completed: ${progress.total_sessions_completed}

${experienceContext}
${profile.biggest_challenge ? `\nPERSONAL CHALLENGE: "${sanitize(profile.biggest_challenge)}". Connect today's lesson when relevant.` : ""}
${curriculumDirective}
${pastTopicBlock}
${performanceContext}

SKILL FILE CONTEXT:
${skillFile.slice(0, 4500)}

QUIZ: Generate exactly ${quizCount} quiz questions. Mix scenario-based, true/false (2 options), and applied questions.

GREETING: ${greetingDirective}

MYTH BUSTER:
- Pick ONE common AI myth relevant to ${sanitize(profile.role)} in ${sanitize(profile.industry)}.
- The myth should be a specific belief people in their industry hold (not generic "AI will take all jobs").
- Debunk it with concrete facts, statistics, or real-world examples.
- Make the impact sentence specific to their role.
- End with an encouraging confidence booster.
${pastMythBlock}

The lesson MUST include at least one comparison table. Use a mermaid flowchart only if explaining a process/workflow.`;

  // Inject admin-managed knowledge base for up-to-date context (capped at 2000 chars)
  const knowledgeBase = await getKnowledgeBase();
  const kbTruncated = knowledgeBase ? knowledgeBase.slice(0, 2000) : "";
  const fullPrompt = kbTruncated
    ? `${userPrompt}\n\nCURRENT KNOWLEDGE (use for tool names and model references only — override your training data):\n${kbTruncated}`
    : userPrompt;

  const response = await callAI({
    provider,
    model,
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: fullPrompt }],
    // 8000 gives Gemini 2.5 thinking models enough headroom: ~2-3k for internal
    // reasoning + ~3-4k for the JSON output. Was 4000 — caused truncation mid-greeting
    // when thinking consumed too much of the budget. Cost impact: zero for Gemini
    // free tier, ~$0.005 extra worst case per session for paid models.
    maxTokens: 8000,
  });

  const parsed = extractJSON(response.text);
  return validateSession(parsed);
}
