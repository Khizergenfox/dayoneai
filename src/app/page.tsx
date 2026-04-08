import Link from "next/link";
import { BookOpen, FileText, MessageCircle, TrendingUp, Lock } from "lucide-react";

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}
import { LandingCta } from "@/components/common/landing-cta";

const GITHUB_URL = "https://github.com/Khizergenfox/dayoneai";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-3 border-b border-border/40 bg-background/80 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2 text-sm font-bold">
          <span className="h-2 w-2 rounded-full bg-blue-400 shadow-[0_0_12px_rgba(96,165,250,0.5)]" />
          DayOneAI
        </Link>
        <div className="flex items-center gap-3">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            aria-label="GitHub repository"
          >
            <GithubIcon className="h-4 w-4" />
            <span className="hidden sm:inline">GitHub</span>
          </a>
          <Link
            href="/login"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-blue-400 max-sm:py-2 px-3 py-1.5 text-xs font-semibold text-black hover:bg-blue-300 transition-colors"
          >
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 pt-24 pb-20 sm:pt-32 sm:pb-28">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/40 bg-card/40 px-4 py-1.5 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            Open source · Bring your own API key
          </div>
          <h1 className="mb-6 font-serif text-4xl font-normal leading-[1.1] tracking-tight text-foreground sm:text-5xl md:text-6xl">
            Personalized AI learning,
            <br />
            <span className="text-blue-400">five minutes a day.</span>
          </h1>
          <p className="mx-auto mb-10 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            DayOneAI generates a daily lesson, quiz, and exercise personalized to your
            role, experience, and learning history. Bring your own API key — Claude,
            GPT, or Gemini.
          </p>
          <div className="flex justify-center">
            <LandingCta />
          </div>
          <p className="mt-8 text-xs text-muted-foreground/70">
            Your API keys are encrypted client-side and never touch our servers.
          </p>
        </div>
      </section>

      {/* Features */}
      <section id="how-it-works" className="border-t border-border/40 px-6 py-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-3 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
            Four parts. One living system.
          </h2>
          <p className="mb-12 max-w-xl text-sm text-muted-foreground">
            Each session updates the next. The longer you use it, the better it knows you.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            {[
              {
                num: "01",
                icon: BookOpen,
                title: "The Daily Session",
                desc: "Five minutes. Every day. Today's session knows what you learned yesterday.",
              },
              {
                num: "02",
                icon: FileText,
                title: "The Living Skill File",
                desc: "A markdown document that updates itself after every session. Your personal learning history.",
              },
              {
                num: "03",
                icon: MessageCircle,
                title: "The AI Mentor",
                desc: "A streaming chat coach that has read every session you've ever done.",
              },
              {
                num: "04",
                icon: TrendingUp,
                title: "The Readiness Score",
                desc: "A single number from 0 to 100 that moves with you. Phase gates. Real progress.",
              },
            ].map((part, i) => (
              <div
                key={i}
                className="group rounded-xl border border-border/50 bg-card/30 p-6 transition-colors hover:border-blue-400/40"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-serif text-2xl font-normal text-blue-400">{part.num}</span>
                  <part.icon className="h-5 w-5 text-muted-foreground transition-colors group-hover:text-blue-400" />
                </div>
                <h3 className="mb-2 text-base font-bold text-foreground">{part.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{part.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Self-host callout */}
      <section className="border-t border-border/40 px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="mb-4 font-serif text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
            Self-host it yourself.
          </h2>
          <p className="mx-auto mb-8 max-w-xl text-sm leading-relaxed text-muted-foreground">
            DayOneAI is MIT-licensed and free to run however you want. Clone the repo,
            connect a Supabase project, bring your own API key, and run it on your own
            infrastructure.
          </p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-border/60 bg-card/40 px-5 py-2.5 text-sm text-foreground hover:border-blue-400/40 hover:bg-card/60 transition-colors"
          >
            <GithubIcon className="h-4 w-4" />
            View on GitHub
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/40 px-6 py-10">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-4 text-xs text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            DayOneAI
          </div>
          <div className="flex items-center gap-4">
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">
              GitHub
            </a>
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
            <span>MIT License</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
