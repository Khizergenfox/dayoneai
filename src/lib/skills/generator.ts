import { callAI } from "@/lib/ai/client";
import { getKnowledgeBase } from "@/lib/knowledge-base";
import type { AIProvider } from "@/types/api";
import type { UserProfile } from "@/types/profile";

const SYSTEM_PROMPT = `You are a career development expert specializing in AI readiness. Your role is to create a comprehensive, personalized "skill file" — a living document that captures everything the AI needs to know about this professional to deliver personalized daily learning sessions.

IMPORTANT GUIDELINES:
- Use ONLY validated, authoritative sources
- Be specific to the user's exact role and industry — not generic AI advice
- Write in a warm, direct, coaching tone
- Structure the output as clean Markdown

Generate the skill file with these exact sections:

## About Me
(2-3 sentences summarizing who this person is based on their profile)

## My AI Journey
(Starting state — what they likely know and don't know. Be specific based on their AI knowledge level and tools they use.)

## AI Landscape for My Role
(Current state of AI in their specific role and industry — what's changing, what peers are doing)

## Curriculum
THIS IS THE MOST IMPORTANT SECTION. Generate a numbered, ordered list of 25-30 lesson topics that form a complete learning path from their current level to mastery. Each topic MUST have a phase tag.

Format each line EXACTLY like this:
1. [foundations] Topic Title Here
2. [foundations] Another Topic
...
9. [role_specific] AI for Their Exact Role
...
17. [hands_on] Practical Project Topic
...
23. [stay_current] Advanced Topic

Rules for the curriculum:
- [foundations]: 5-8 topics. Fewer for power_users (skip basics), more for beginners.
- [role_specific]: 6-8 topics tailored to their EXACT role, specialization, and industry.
- [hands_on]: 5-7 topics with practical projects they can do at work.
- [stay_current]: 4-6 topics on evaluation, emerging tools, and advanced techniques.
- Total: 25-30 topics.
- Topics MUST progress logically — each builds on the previous.
- If they already use certain tools, don't include basic introductions to those tools.
- If they shared a work challenge, at least 3 topics should directly address it.
- Be SPECIFIC to their role. A "Frontend Engineer" gets different topics than a "Product Manager".

## Tools to Explore
(5-7 AI tools most relevant to their specific role, with one-line descriptions)

## Common Myths in My Field
(3-4 AI myths specific to their industry/role, debunked)

Do NOT include "Session History" sections — these are populated automatically.`;

export async function generateSkillFile(
  profile: UserProfile,
  provider: AIProvider,
  model: string
): Promise<string> {
  const experienceLabel = profile.experience_level === "early" ? "0-2 years"
    : profile.experience_level === "mid" ? "3-6 years"
    : profile.experience_level === "lead" ? "VP+ / Executive"
    : "7+ years";

  const aiLevelLabel = profile.ai_knowledge_level === "curious" ? "Complete beginner — hasn't used AI tools"
    : profile.ai_knowledge_level === "experimenter" ? "Tried AI a few times (e.g. ChatGPT)"
    : profile.ai_knowledge_level === "regular" ? "Uses AI tools weekly for work"
    : profile.ai_knowledge_level === "power_user" ? "Daily AI user — writes prompts, automates, or builds with AI"
    : "General interest";

  const toolsList = profile.tools_used?.length > 0 && !profile.tools_used.includes("None yet")
    ? profile.tools_used.join(", ")
    : "No AI tools used yet";

  const goalsList = profile.goals?.length > 0
    ? profile.goals.join(", ")
    : "Stay relevant in the AI era";

  const userPrompt = `Create a personalized skill file for this professional:

- Name: ${profile.display_name || "User"}
- Role: ${profile.role || "Professional"}
- Role Specialization: ${profile.role_specialization || "General"}
- Experience Level: ${profile.experience_level || "mid"} (${experienceLabel})
- Industry: ${profile.industry || "General"}
- AI Knowledge Level: ${aiLevelLabel}
- AI Tools Already Using: ${toolsList}
- Goals: ${goalsList}
- Biggest Work Challenge: ${profile.biggest_challenge || "Not specified"}

CRITICAL: The ## Curriculum section must have 25-30 numbered topics with phase tags. This curriculum will be used to generate daily lessons in order. Make it specific to their exact role and industry.

Generate a thorough, personalized skill file in Markdown format.`;

  // Inject admin-managed knowledge base for up-to-date tool names and facts (capped at 2000 chars)
  const knowledgeBase = await getKnowledgeBase();
  const kbTruncated = knowledgeBase ? knowledgeBase.slice(0, 2000) : "";
  const fullPrompt = kbTruncated
    ? `${userPrompt}\n\nCURRENT KNOWLEDGE (use for tool names and model references):\n${kbTruncated}`
    : userPrompt;

  const response = await callAI({
    provider,
    model,
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: fullPrompt }],
    maxTokens: 3500,
  });

  return response.text;
}
