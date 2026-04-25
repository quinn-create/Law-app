/* eslint-disable no-console */
/**
 * Register the Telegram webhook for the production deployment.
 * Usage: `npx tsx scripts/set-webhook.ts`
 *
 * Reads from .env.local. Requires:
 *   TELEGRAM_BOT_TOKEN
 *   TELEGRAM_WEBHOOK_SECRET
 *   APP_URL  (e.g. https://quinns-tasks.vercel.app)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadDotEnv() {
  const path = resolve(process.cwd(), ".env.local");
  try {
    const txt = readFileSync(path, "utf8");
    for (const line of txt.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      if (process.env[k] === undefined) process.env[k] = v;
    }
  } catch {
    /* no .env.local — fall back to whatever is already set */
  }
}

async function main() {
  loadDotEnv();

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const appUrl = process.env.APP_URL;
  if (!token) throw new Error("Missing TELEGRAM_BOT_TOKEN");
  if (!secret) throw new Error("Missing TELEGRAM_WEBHOOK_SECRET");
  if (!appUrl) throw new Error("Missing APP_URL");

  const webhookUrl = `${appUrl.replace(/\/$/, "")}/api/telegram`;
  const url = `https://api.telegram.org/bot${token}/setWebhook`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: webhookUrl,
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: true,
    }),
  });
  const json = await res.json();
  if (!res.ok || json.ok === false) {
    console.error("setWebhook failed:", json);
    process.exit(1);
  }
  console.log("✅ Webhook set:", webhookUrl);
  console.log(json);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
