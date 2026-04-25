# Quinn's Tasks

A Telegram-driven reminder & task system for **Quinn Rodriguez Law PLLC**.
Text the bot in plain English. See everything on a clean web dashboard. Get
one tidy email every weekday morning at 6 AM CT.

```
                ┌────────────────────────────────────┐
                │  Telegram client (your phone)      │
                └─────────┬──────────────────────────┘
                          │ webhook (HTTPS, secret-token)
                          ▼
┌────────────────────────────────────────────────────────────────┐
│ Vercel deployment (single Next.js 15 app)                      │
│                                                                │
│  /api/telegram ──► grammY ──► Claude Haiku 4.5 (tool-use)      │
│                                  │ (chrono fallback)           │
│                                  ▼                             │
│  /api/cron/daily-digest ──► Resend + React Email               │
│                                  │                             │
│  /dashboard (RSC + Server Actions)                             │
│                                  ▼                             │
│                            Supabase (Postgres + RLS + Auth)    │
└────────────────────────────────────────────────────────────────┘
```

## Stack

- **Next.js 15** App Router on Vercel — dashboard + bot webhook + cron in one deploy
- **Supabase** — Postgres + Auth (magic-link), per-row isolation via RLS
- **grammY** — Telegram bot framework (`webhookCallback("std/http")` → Route Handler)
- **Anthropic Claude Haiku 4.5** — strict tool-use to extract `{title, priority, due_iso, …}`
- **chrono-node** — pure-JS date parsing fallback when Claude is unreachable
- **Resend** + **React Email** — daily digest email
- **Vercel Cron** — fires `0 11 * * *` UTC (= 6 AM CDT / 5 AM CST)
- **shadcn/ui + Tailwind** — dashboard UI
- **TypeScript strict**, zod-validated env

## What you do (manual setup)

See **[SETUP.md](./SETUP.md)** for the full step-by-step list:
Supabase project + SQL migration, BotFather bot, Telegram user ID, Resend
domain DNS, Anthropic API key, two `openssl` secrets, Vercel env vars,
webhook registration, magic-link signin, `/link CODE` to bind your Telegram
account.

## Local dev

```bash
npm install
cp .env.local.example .env.local   # then fill it in (see SETUP.md)
npm run dev                         # http://localhost:3000
```

For local Telegram testing, expose `localhost:3000` over HTTPS (e.g.
`cloudflared tunnel --url http://localhost:3000`), set `APP_URL` to that URL
in `.env.local`, then run:

```bash
npm run webhook:set
```

When you're done, `npm run webhook:delete` removes the webhook.

## Acceptance test checklist

Matches §2 of the project spec.

1. **Webhook auth** — `curl -X POST https://<vercel>/api/telegram` → **401**.
2. **Whitelist** — non-listed Telegram user gets *"This bot is private."*; the
   server logs `[telegram] rejected non-whitelisted user_id=...`.
3. **Parse smoke test** — message `ultra important: file MSJ in Smith v Jones by Friday 2pm`
   → bot replies confirming title `File MSJ in Smith v Jones`, priority **ULTRA**,
   due `<next Friday> 2:00 PM CT`.
4. **Someday task** — `someday — read Volokh on Tennessee evidence` → priority
   **MEDIUM**, due `null`, appears under `/long` and the dashboard's Long-term tab.
5. **Cron** — Vercel dashboard → Cron Jobs → **Run now** on `/api/cron/daily-digest`
   → digest email arrives within ~30s with 🔥 Overdue, ⚡ Today, 📅 This Week,
   🗂 Someday sections rendered.
6. **Dashboard CRUD** — add via the form, click ✅ Done, snooze 1d, edit, delete.
7. **RLS isolation** — in Supabase SQL Editor, run `select count(*) from tasks`
   while authenticated as the `anon` role. Without a JWT it should return **0**;
   with the service role it returns the actual count.

## Layout

```
quinns-tasks/
├── SETUP.md               # the manual checklist
├── supabase/migrations/   # 0001_init.sql — schema + RLS
├── scripts/               # set/delete-webhook utilities
├── emails/DailyDigest.tsx # React Email template
├── src/app/
│   ├── login/             # magic-link signin
│   ├── auth/callback/     # Supabase OTP exchange
│   ├── dashboard/         # task list, settings, add (Server Actions)
│   └── api/
│       ├── telegram/      # bot webhook (Node runtime)
│       └── cron/daily-digest/
├── src/lib/
│   ├── env.ts             # zod-validated env, server-only secrets cordoned off
│   ├── supabase/          # server / client / admin (service-role)
│   ├── telegram/          # bot, handlers, parse (Claude + chrono)
│   ├── tasks/             # queries (digest buckets) + mutations
│   ├── email/send-digest.ts
│   └── time.ts            # CT helpers (date-fns-tz)
└── src/types/db.ts        # Supabase types — `npm run db:types` to regenerate
```

## Defaults & tradeoffs

- **Cron timing** — `0 11 * * *` UTC means the digest fires at 6 AM CDT
  (Mar–Nov) and 5 AM CST (Nov–Mar). Vercel Hobby cron may fire any time
  within the configured hour. Acceptable for v1; upgrade to Pro for tighter
  guarantees.
- **Single recipient** — `/api/cron/daily-digest` iterates over every profile,
  but the v1 digest goes only to `EMAIL_TO`. When Kelly's account comes
  online, swap `to: env.EMAIL_TO` for `to: profile.email` (or add a
  per-profile notify column).
- **Service role usage** — only `/api/telegram` and `/api/cron/daily-digest`
  use it. Both gate on a verified secret before any DB call. All queries
  filter by `user_id` explicitly because the service role bypasses RLS.
- **Hand-written types** — `src/types/db.ts` is hand-rolled so the project
  type-checks before the Supabase CLI is wired up. Run `npm run db:types`
  after setting `SUPABASE_PROJECT_REF` to regenerate from the live schema.
- **Feedback latency** — text the bot, get a reply in ~3–6 s. Most of that is
  the Anthropic round-trip; we send `chat_action: typing` immediately so the
  Telegram UX doesn't feel dead.

## Out of scope for v1

SMS / push, Google/Outlook calendar sync, file attachments, mobile app,
cross-user task sharing.
