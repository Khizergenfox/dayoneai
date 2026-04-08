"use client";

interface FollowUpPillsProps {
  response: string;
  onSelect: (text: string) => void;
}

/** Generate 2-3 contextual follow-up suggestions from the AI response */
function generateFollowUps(response: string): string[] {
  const followUps: string[] = [];

  // Always offer a practical application
  followUps.push("How can I apply this at work?");

  // If response has a bolded term, offer to explain it
  const boldTerms = response.match(/\*\*([^*]{3,30})\*\*/g);
  if (boldTerms?.[0]) {
    const term = boldTerms[0].replace(/\*/g, "");
    followUps.push(`Explain "${term}" in simpler terms`);
  }

  // Offer a real-world example
  followUps.push("Give me a real-world example");

  return followUps.slice(0, 3);
}

export function FollowUpPills({ response, onSelect }: FollowUpPillsProps) {
  const followUps = generateFollowUps(response);

  if (followUps.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-2 ml-1">
      {followUps.map((text) => (
        <button
          key={text}
          type="button"
          onClick={() => onSelect(text)}
          className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors max-sm:max-w-full max-sm:whitespace-normal max-sm:text-left"
          aria-label={`Follow up: ${text}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
