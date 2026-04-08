import { callAI } from "@/lib/ai/client";
import type { AIProvider } from "@/types/api";
import type { SkillUpdateData } from "@/types/profile";

const SYSTEM_PROMPT = `You are updating a professional's AI learning skill file. You will receive the current skill file and new data from a completed session.

RULES:
- Do NOT regenerate the entire file from scratch
- Make targeted, incremental updates to the relevant sections
- Add new entries to "Session History" section
- Update "Learning Preferences" based on engagement patterns
- Update "My AI Journey" to reflect growth
- Keep all existing content intact unless it needs correction
- Return the COMPLETE updated skill file in Markdown format
- Use authoritative sources only`;

/** Validate AI-updated skill file — if critical sections are missing, keep the original */
function validateSkillFile(updated: string, original: string): string {
  if (updated.trim().length < 200) {
    console.warn("[SkillUpdate] AI response too short — keeping original");
    return original;
  }

  if (!updated.includes("## Curriculum")) {
    console.warn("[SkillUpdate] AI response missing ## Curriculum — keeping original");
    return original;
  }

  const curriculumMatch = updated.match(/## Curriculum\n([\s\S]*?)(?=\n## |\s*$)/);
  if (curriculumMatch) {
    const lines = curriculumMatch[1].split("\n").filter(l => /^\d+\./.test(l.trim()));
    if (lines.length < 10) {
      console.warn(`[SkillUpdate] Curriculum only has ${lines.length} topics (expected 10+) — keeping original`);
      return original;
    }
  }

  return updated;
}

export async function updateSkillFile(
  currentSkillFile: string,
  updateData: SkillUpdateData,
  provider: AIProvider,
  model: string
): Promise<string> {
  const updateDetails = [];

  if (updateData.sessionTopic) {
    updateDetails.push(`Session topic: ${updateData.sessionTopic}`);
  }
  if (updateData.quizCorrect !== undefined) {
    updateDetails.push(
      `Quiz result: ${updateData.quizCorrect ? "Correct" : "Incorrect"}`
    );
  }
  if (updateData.exerciseResponse) {
    updateDetails.push(
      `Exercise response: "${updateData.exerciseResponse}"`
    );
  }
  if (updateData.mentorConversationSummary) {
    updateDetails.push(
      `Mentor conversation: ${updateData.mentorConversationSummary}`
    );
  }
  if (updateData.newInsights?.length) {
    updateDetails.push(
      `New insights: ${updateData.newInsights.join(", ")}`
    );
  }

  const userPrompt = `Here is the current skill file:

---
${currentSkillFile}
---

New data to incorporate:
${updateDetails.join("\n")}
Date: ${new Date().toISOString().split("T")[0]}

Update the skill file incrementally with this new information. Return the complete updated Markdown. Keep the total file under 3000 words — summarize older session history entries if needed.`;

  const response = await callAI({
    provider,
    model,
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
    maxTokens: 3500,
  });

  // Cap the skill file at ~5000 chars, then validate before returning
  const result = response.text;
  const capped = result.length > 5000 ? result.slice(0, 5000) + "\n\n*[Skill file trimmed]*" : result;
  return validateSkillFile(capped, currentSkillFile);
}
