/* eslint-disable no-console */
/**
 * Unregister the Telegram webhook.
 * Usage: `npx tsx scripts/delete-webhook.ts`
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadDotEnv() {
  const path = resolve(process.cwd(), ".env.local");
  try {
    const txt = readFileSync(path, "utf8");
    for (const line of txt.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq < 0) continue;
      const k = t.slice(0, eq).trim();
      let v = t.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (process.env[k] === undefined) process.env[k] = v;
    }
  } catch {
    /* ignore */
  }
}

async function main() {
  loadDotEnv();
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Missing TELEGRAM_BOT_TOKEN");
  const res = await fetch(
    `https://api.telegram.org/bot${token}/deleteWebhook?drop_pending_updates=true`
  );
  const json = await res.json();
  if (!res.ok || json.ok === false) {
    console.error("deleteWebhook failed:", json);
    process.exit(1);
  }
  console.log("✅ Webhook deleted.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
