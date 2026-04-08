<div align="center">

# DayOneAI

### Personalized AI learning. Five minutes a day.

A daily learning platform that generates a lesson, quiz, exercise, and myth-buster
personalized to your role, experience, and learning history. Bring your own API
key — Claude, GPT, or Gemini.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-green)](https://supabase.com/)

[Report a bug](../../issues) · [Request a feature](../../issues)

</div>

---

## What is this?

DayOneAI generates a personalized daily learning session for you — a lesson, three
quizzes, a practical exercise, and a myth-buster — based on your role, your
experience, and everything you've learned in past sessions. It's like having a
senior colleague who's been teaching you AI for a year.

**The twist:** every session is generated live, on the fly, for you. There is no
content library. No pre-made courses. Your learning path updates itself after every
session.

## Why we built it

Most "personalized" learning platforms assign you to a track. They pick a pre-made
course from a library and call it your path. The content was written once, for
everyone. It doesn't know you.

We wanted something that does. Something that reads your profile, your phase, your
past quiz performance, and your evolving knowledge — and builds a lesson for you
from scratch. Every single time.

So we built it. This is it.

## Features

- 🧠 **Real-time personalized lessons** — generated live from your context, never pre-made
- 📝 **Living Skill File** — a markdown document that updates itself after every session
- 💬 **Streaming AI Mentor** — context-aware chat that has read every session you've ever done
- 🎯 **Quiz + Exercise + Myth-buster** — four structured learning activities per session
- 📊 **AI Readiness Score** — track your growth from 0 to 100 with phase gates and decay
- 🔀 **Multi-provider AI routing** — bring Claude, OpenAI, Gemini, or any combination
- 🔐 **Client-side encryption** — your API keys never touch any server (AES-256, browser-native)
- 🪶 **Lightweight stack** — Next.js + Supabase, no complex infrastructure
- 🌙 **Dark mode** — first-class

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4, shadcn/ui
- **Backend:** Supabase (PostgreSQL + Auth + Row-Level Security)
- **AI:** Multi-provider — Anthropic Claude, OpenAI, Google Gemini
- **Security:** Client-side AES-256 encryption via SubtleCrypto
- **Deployment:** Vercel, or anywhere Next.js runs

## Quick start

```bash
# 1. Clone it
git clone https://github.com/Khizergenfox/dayoneai.git
cd dayoneai

# 2. Install dependencies
npm install

# 3. Set up Supabase
# Create a free project at https://supabase.com
# Open the SQL Editor and run the entire SUPABASE_SCHEMA.sql file

# 4. Configure environment variables
cp .env.example .env.local
# Edit .env.local and add your Supabase URL + anon key

# 5. Run it
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign up. After onboarding,
you'll be asked to add an API key from
[Anthropic](https://console.anthropic.com),
[OpenAI](https://platform.openai.com), or
[Google AI Studio](https://aistudio.google.com).
Your key is encrypted with AES-256 in your browser and stored only in your
localStorage — it never reaches any server.

## Self-hosting

DayOneAI runs anywhere Next.js runs — Vercel, Netlify, Cloudflare Pages, a VPS,
Docker, or your laptop. You'll need:

1. A **Supabase project** (free tier works) with the schema from
   [`SUPABASE_SCHEMA.sql`](./SUPABASE_SCHEMA.sql) applied
2. An **AI provider API key** (Anthropic, OpenAI, or Google) — added by users in
   the app, not on the server
3. A **place to host Next.js** — Vercel is easiest. `npm run build && npm start`
   works anywhere

That's the entire setup. There are no server-side AI keys to configure, no
background workers, no Redis, no queue. The architecture is intentionally simple
because the magic happens in the browser and the database.

## Architecture in one paragraph

DayOneAI is a thin Next.js app over Supabase. When a user starts a session, the
client reads their profile, progress, skill file, and past sessions from Supabase,
assembles a context window in the browser, and calls the AI provider directly with
the user's encrypted-then-decrypted API key. The response is parsed, validated, and
written back to Supabase. The skill file is updated. The next session reads the
updated file. There is no proxy, no API key on the server, and no background
processing — everything happens in the browser at request time.

## DayOneAI Cloud vs. Self-hosted

|                                  | Self-hosted | [DayOneAI Cloud](https://dayoneai.vercel.app) |
| -------------------------------- | :---------: | :-------------------------------------------: |
| All core learning features       |     ✅      |                      ✅                       |
| Bring your own API key           |     ✅      |                      ✅                       |
| Source code access               |     ✅      |                       —                       |
| Zero configuration               |      —      |                      ✅                       |
| Managed infrastructure           |      —      |                      ✅                       |
| Automatic updates                |      —      |                      ✅                       |
| Priority support                 |      —      |                      ✅                       |
| Team accounts *(coming soon)*    |      —      |                      ✅                       |
| Progress analytics *(coming soon)* |    —      |                      ✅                       |

**Both versions are real and complete.** Self-host if you want infrastructure
control. Use the hosted version if you want someone else to run it. Either way,
your data is yours and your API key never leaves your browser.

## Contributing

Issues and pull requests welcome. Before opening a PR:

1. **Open an issue first** to discuss bigger changes
2. Make sure `npm run lint` and `npm run build` pass
3. Keep the coding style consistent with the existing code

Small fixes, documentation improvements, and bug reports are appreciated just as
much as big features.

## License

[MIT](./LICENSE) — do whatever you want with it. Attribution appreciated but not
required.

## Acknowledgments

Built with [Next.js](https://nextjs.org), [Supabase](https://supabase.com),
[Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com), and
the Anthropic, OpenAI, and Google APIs. Inspired by the belief that personalized
learning shouldn't require a PhD in educational technology.

---

<div align="center">

Made by [Khizer Hussain](https://github.com/Khizergenfox).
If this helped you, **consider starring the repo** — it's the easiest way to say thanks.

</div>
