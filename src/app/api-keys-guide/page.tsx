import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Sparkles, Key, Shield, ArrowLeft } from "lucide-react";
import Link from "next/link";

const PROVIDERS = [
  {
    name: "Google Gemini",
    badge: "Recommended — Free",
    badgeColor: "bg-green-500/10 text-green-500 border-green-500/30",
    icon: "G",
    iconBg: "bg-blue-500/10 text-blue-500",
    url: "https://aistudio.google.com",
    keyFormat: "Starts with AIza...",
    steps: [
      { title: "Visit Google AI Studio", detail: "Go to aistudio.google.com and sign in with your Google account. No separate registration needed — it uses your existing Google login." },
      { title: 'Click "Get API key"', detail: 'In the left sidebar, find and click the "Get API key" button. This opens the API key management page.' },
      { title: 'Click "Create API key"', detail: "Click the blue \"Create API key\" button. You may be asked to select a Google Cloud project — just use the default one." },
      { title: "Copy your key", detail: "Your API key will appear on screen. Click the copy icon to copy it to your clipboard. You can always view it again later in AI Studio." },
      { title: "Paste in DayOneAI", detail: 'Go back to DayOneAI, select "Google Gemini", paste your key, and click Save & Test.' },
    ],
    notes: [
      "No credit card required — Gemini offers a generous free tier",
      "Free tier includes: Gemini 2.5 Flash (10 req/min), Gemini 2.5 Pro (5 req/min)",
      "Perfect for 1-2 daily learning sessions",
    ],
  },
  {
    name: "OpenAI",
    badge: "$5 Free Credits",
    badgeColor: "bg-amber-500/10 text-amber-500 border-amber-500/30",
    icon: "O",
    iconBg: "bg-emerald-500/10 text-emerald-500",
    url: "https://platform.openai.com",
    keyFormat: "Starts with sk-...",
    steps: [
      { title: "Create an OpenAI account", detail: "Go to platform.openai.com and click \"Sign up\". Create your account with email, Google, Microsoft, or Apple. You'll need to verify your email and phone number." },
      { title: "Set up billing", detail: "Go to Settings → Billing in the left sidebar. Add a credit card. New accounts get $5 free credits (expires in 3 months). After that, you pay only for what you use." },
      { title: "Go to API Keys", detail: 'Click "API keys" in the left sidebar, or go directly to platform.openai.com/api-keys.' },
      { title: "Create a new key", detail: 'Click "Create new secret key". Give it a name like "DayOneAI". Click "Create secret key".' },
      { title: "Copy immediately", detail: "Important: OpenAI only shows the key ONCE. Copy it right away and paste it in DayOneAI. If you lose it, you'll need to create a new one." },
    ],
    notes: [
      "New accounts get $5 free credits (expires after 3 months)",
      "After credits expire, pay-as-you-go — typically pennies per session",
      "This is platform.openai.com (the API), not chatgpt.com (the chatbot)",
    ],
  },
  {
    name: "Anthropic (Claude)",
    badge: "Paid Only",
    badgeColor: "bg-purple-500/10 text-purple-500 border-purple-500/30",
    icon: "C",
    iconBg: "bg-orange-500/10 text-orange-500",
    url: "https://console.anthropic.com",
    keyFormat: "Starts with sk-ant-...",
    steps: [
      { title: "Create an Anthropic account", detail: "Go to console.anthropic.com and click \"Sign Up\". Enter your email and create a password. Verify your email address." },
      { title: "Add billing", detail: "Go to Settings → Billing and add a payment method. Anthropic requires billing setup before you can use the API." },
      { title: "Go to API Keys", detail: 'Navigate to Settings → API Keys in the console, or go directly to console.anthropic.com/account/keys.' },
      { title: "Create a key", detail: 'Click "Create Key". Give it a name like "DayOneAI". Click "Create".' },
      { title: "Copy immediately", detail: "Important: The key is only shown ONCE. Copy it right away and paste it in DayOneAI. If you lose it, create a new one." },
    ],
    notes: [
      "No free tier — requires a credit card",
      "Pay-as-you-go pricing, typically a few cents per session",
      "Claude is known for high-quality, nuanced responses",
    ],
  },
];

export default function ApiKeysGuidePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        {/* Header */}
        <div className="mb-8 text-center">
          <Link href="/onboarding" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to setup
          </Link>
          <div className="flex justify-center mb-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Key className="h-6 w-6 text-primary" />
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">How to Get Your API Key</h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            DayOneAI needs an AI provider API key to generate your personalized lessons. Follow the steps below for your preferred provider.
          </p>
        </div>

        {/* Security note */}
        <div className="flex items-start gap-3 rounded-lg border border-green-500/20 bg-green-500/5 px-4 py-3 mb-8">
          <Shield className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-green-500">Your key is safe.</span> It&apos;s encrypted and stored in your browser only. DayOneAI never sees, stores, or transmits your key to any server.
          </p>
        </div>

        {/* Provider guides */}
        <div className="space-y-6">
          {PROVIDERS.map((provider) => (
            <Card key={provider.name}>
              <CardHeader>
                <div className="flex items-center justify-between gap-3 max-sm:flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center text-lg font-bold shrink-0 ${provider.iconBg}`}>
                      {provider.icon}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-lg">{provider.name}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">Key format: {provider.keyFormat}</p>
                    </div>
                  </div>
                  <Badge className={`text-xs shrink-0 ${provider.badgeColor}`}>
                    {provider.badge}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Steps */}
                <div className="space-y-3">
                  {provider.steps.map((step, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary mt-0.5">
                        {i + 1}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{step.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes */}
                <div className="rounded-lg bg-muted/50 p-3 space-y-1">
                  {provider.notes.map((note, i) => (
                    <p key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                      <Sparkles className="h-3 w-3 mt-0.5 shrink-0 text-primary" />
                      {note}
                    </p>
                  ))}
                </div>

                {/* CTA */}
                <a
                  href={provider.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  Open {provider.name} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Bottom tip */}
        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">
            We recommend <span className="font-medium text-foreground">Google Gemini</span> for beginners — it&apos;s free, fast, and works great with DayOneAI.
          </p>
          <Link href="/onboarding" className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to setup
          </Link>
        </div>
      </div>
    </div>
  );
}
