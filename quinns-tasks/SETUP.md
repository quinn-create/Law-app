# SETUP.md — Manual steps to bring "Quinn's Tasks" online

This file is the human-only checklist. The codebase is fully written; these are the
buttons you (Quinn) have to push outside this repo before the bot, dashboard, and
daily-digest email actually work.

Work through the sections in order. Each step lists exactly which env var(s) you
populate when it's done. The full env list lives in `.env.local.example`.

---

## 1. Supabase (database + auth)

1. Go to <https://supabase.com/dashboard> and create a new project
   (e.g. project name `quinns-tasks`, region `us-east-1`).
2. Wait for it to finish provisioning (~1 min).
3. **Project Settings → API** — copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `publishable` API key (`sb_publishable_…`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - If your project is on the legacy key system, use the `anon` JWT instead.
   - `secret` API key (`sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY`
     - This bypasses RLS. Keep it server-only. Never paste it into a client file.
   - The project ref (the slug in the URL, e.g. `abcdwxyz`) → `SUPABASE_PROJECT_REF`
4. **SQL Editor → New query** — paste the full contents of
   `supabase/migrations/0001_init.sql` and click **Run**. You should see
   `Success. No rows returned.`
5. **Authentication → Providers → Email** — make sure "Enable Email provider" is on
   and "Confirm email" is **off** for magic-link convenience. Set the Site URL to
   your Vercel URL once you have it (step 7), and add it under
   "Redirect URLs" as `https://<your-vercel-domain>/auth/callback`.

---

## 2. Telegram BotFather (your bot)

1. In Telegram, open a chat with `@BotFather` and send `/newbot`.
2. Pick a display name (e.g. `Quinn's Tasks`) and a username ending in `bot`
   (e.g. `quinns_tasks_bot`).
3. Copy the HTTP API token BotFather replies with → `TELEGRAM_BOT_TOKEN`.
4. While still chatting with BotFather, run `/setcommands`, pick the bot, and
   paste this exact block:

   ```
   start - Welcome and link instructions
   link - Connect this Telegram account to your Quinn's Tasks dashboard (usage: /link CODE)
   help - Show all available commands
   today - List today's open tasks
   list - List the next 7 days of tasks
   long - List someday/long-term tasks
   done - Mark a task complete (usage: /done <number>)
   snooze - Snooze a task (usage: /snooze <number> 1d|3d|1w)
   del - Delete a task (usage: /del <number>)
   ```

5. Optionally `/setdescription`, `/setabouttext`, `/setuserpic` for polish.

---

## 3. Find your Telegram user ID

1. Open Telegram, message `@userinfobot`.
2. It replies with your numeric ID (e.g. `123456789`).
3. Put that number in `ALLOWED_TELEGRAM_USER_IDS`. When Kelly joins later, add
   her ID comma-separated: `ALLOWED_TELEGRAM_USER_IDS=123456789,987654321`.

Anyone whose ID is not on this list will get "This bot is private." and the
attempt is logged on the server (visible in Vercel function logs).

---

## 4. Resend (transactional email)

1. Sign up at <https://resend.com>.
2. **Domains → Add Domain → `quinnrodriguezlaw.com`**.
3. Resend shows a list of DNS records (SPF `TXT`, DKIM `TXT` x2-3, optional
   DMARC `TXT`, optional MX for `send.`). Add each one in your domain registrar
   / DNS provider exactly as shown.
4. Wait for the domain to flip to **Verified** (usually <15 min, sometimes a few
   hours).
5. **API Keys → Create API Key → "Full access" → name it `quinns-tasks-prod`**.
   Copy the key once — it's only shown on creation. → `RESEND_API_KEY`.
6. Set:
   - `EMAIL_FROM="Quinn's Tasks <tasks@quinnrodriguezlaw.com>"`
   - `EMAIL_TO=<the inbox where you want the daily digest>` (probably your normal
     law-firm email).

> Free tier is 3,000 emails/month with a 100/day cap, which is plenty for one
> daily digest.

---

## 5. Anthropic API key

1. Reuse your existing key from <https://console.anthropic.com>.
2. → `ANTHROPIC_API_KEY`.
3. Leave `ANTHROPIC_MODEL=claude-haiku-4-5` (cheap + fast for short message
   parsing).

---

## 6. Generate two server secrets

In a terminal:

```bash
openssl rand -hex 32   # → CRON_SECRET
openssl rand -hex 32   # → TELEGRAM_WEBHOOK_SECRET
```

Telegram requires the webhook secret to be 1–256 chars from `A-Z a-z 0-9 _ -`,
which `openssl rand -hex` satisfies.

---

## 7. Vercel (hosting)

1. Push this repo to GitHub.
2. <https://vercel.com/new> → import the repo. Framework preset: **Next.js**.
   Root directory: `quinns-tasks/` (the folder containing `package.json`).
3. Before clicking **Deploy**, open **Environment Variables** and paste every
   value from the list in `.env.local.example`. Apply to *Production*, *Preview*,
   and *Development* environments.
4. Deploy. Note the resulting URL (e.g. `https://quinns-tasks.vercel.app`).
5. Set `APP_URL` in Vercel to that URL and re-deploy so it's available at runtime.
6. Go back to Supabase **Authentication → URL Configuration** and add
   `https://<vercel-domain>/auth/callback` as a redirect URL, and set
   `https://<vercel-domain>` as the Site URL.

---

## 8. Register the Telegram webhook

Once the production URL is up:

```bash
# locally, with .env.local populated:
npx tsx scripts/set-webhook.ts
```

That script reads `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `APP_URL`
and POSTs to `https://api.telegram.org/bot<TOKEN>/setWebhook` with
`secret_token` and `allowed_updates=["message","callback_query"]`. Telegram
will then echo that secret back to us as the
`X-Telegram-Bot-Api-Secret-Token` header on every webhook request, which our
`/api/telegram` route verifies.

To unregister (e.g. when switching environments): `npx tsx scripts/delete-webhook.ts`.

---

## 9. Link your Telegram account to your dashboard user

1. Visit `https://<vercel-domain>/login`, sign in via magic link with the email
   you want to own the tasks (probably `me@quinnrodriguezlaw.com`).
2. Once on the dashboard, go to **Settings → Generate Telegram link code**.
3. Copy the 8-character code.
4. In Telegram, message your bot: `/link ABCD1234`.
5. Bot replies "Linked ✅". From now on, every text you send the bot creates
   tasks owned by that dashboard account.

Repeat for Kelly (or any future paralegal) when needed — she gets her own
Supabase user, her own link code, and her own siloed task list.

---

## 10. Verify the cron

The Vercel cron is declared in `vercel.json` to run at `0 11 * * *` (UTC),
which is **6:00 AM CDT** (Mar–Nov) and **5:00 AM CST** (Nov–Mar). Vercel
Hobby plans may fire any time within the hour.

To force a test run today:

1. Vercel dashboard → your project → **Cron Jobs** tab.
2. Click **Run now** next to `/api/cron/daily-digest`.
3. Within ~30 seconds you should receive the digest email at `EMAIL_TO`.

---

## 11. You're done

Send your bot a test message:

> `ultra important: file MSJ in Smith v Jones by Friday 2pm`

You should get a reply within ~5 seconds confirming the task was captured with
priority `ULTRA`, due date `<next Friday> 2:00 PM CT`, and the task should
appear on the dashboard under "Today" / "This Week".
