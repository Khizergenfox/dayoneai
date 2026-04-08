import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-3 w-3" />
          Back
        </Link>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Terms of Service</h1>
          <p className="text-sm text-muted-foreground mt-2">Last updated: April 2026</p>
        </div>

        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">1. Acceptance of Terms</h2>
            <p>By accessing and using DayOneAI, you accept and agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use the service.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">2. Service Description</h2>
            <p>DayOneAI is an open-source AI-powered daily learning platform. The service generates personalized learning content using third-party AI providers (OpenAI, Anthropic, Google) via API keys that you provide.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">3. BYOAPI Model</h2>
            <p>DayOneAI operates on a "Bring Your Own API Key" model. Your API keys are encrypted and stored only in your browser&apos;s local storage. They never touch our servers. You are responsible for any costs incurred through your API key usage with the respective AI providers.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">4. User Data</h2>
            <p>We store your profile information, learning progress, session history, and skill file in our database (Supabase) to provide the service. We do not sell or share your data with third parties.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">5. Open Source</h2>
            <p>DayOneAI is open source under the MIT License. You may inspect, fork, and self-host the code. The source code is available on GitHub.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">6. Disclaimer</h2>
            <p>The service is provided "as is" without warranties of any kind. AI-generated content may contain inaccuracies. DayOneAI is not responsible for decisions made based on the learning content provided.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">7. Contact</h2>
            <p>For questions about these terms, please open an issue on our GitHub repository.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
