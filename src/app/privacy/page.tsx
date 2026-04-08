import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-3 w-3" />
          Back
        </Link>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground mt-2">Last updated: April 2026</p>
        </div>

        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">1. What We Collect</h2>
            <p>We collect: your email address, display name, role, industry, experience level, AI knowledge level, and learning goals (provided during onboarding). We also store your learning progress, session history, quiz responses, exercise responses, and AI mentor conversations.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">2. What We Do NOT Collect</h2>
            <p>We do NOT collect or store your AI API keys on our servers. Your API keys are encrypted using AES-256-GCM and stored only in your browser&apos;s local storage. They are decrypted in memory only when making direct calls from your browser to the AI provider.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">3. How We Use Your Data</h2>
            <p>Your data is used solely to provide personalized learning content, track your progress, and improve your experience. We do not sell, rent, or share your personal data with any third party.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">4. AI Provider Interactions</h2>
            <p>When you use DayOneAI, your browser makes direct API calls to your chosen AI provider (OpenAI, Anthropic, or Google). These calls include your profile context (role, industry, learning history) to generate personalized content. Your API key and these interactions are governed by the respective provider&apos;s privacy policy.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">5. Data Storage</h2>
            <p>Your account data is stored in Supabase (PostgreSQL) with Row Level Security (RLS) enabled, ensuring each user can only access their own data. Data is hosted in secure cloud infrastructure.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">6. Data Deletion</h2>
            <p>You can request deletion of your account and all associated data by contacting us. Since DayOneAI is open source, you can also self-host and maintain full control over your data.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">7. Cookies</h2>
            <p>We use essential cookies for authentication (Supabase session tokens). We do not use tracking cookies or third-party analytics cookies.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">8. Contact</h2>
            <p>For privacy-related questions, please open an issue on our GitHub repository or email the project maintainer.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
