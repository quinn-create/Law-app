import { NextResponse } from "next/server";

import { serverEnv } from "@/lib/env";
import { sendDailyDigest } from "@/lib/email/send-digest";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${serverEnv().CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createSupabaseAdminClient();
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id,email,timezone");
  if (error) {
    console.error("[cron] profile fetch failed", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const env = serverEnv();
  const results: Array<{ user_id: string; sent: boolean; reason?: string }> = [];

  for (const p of profiles ?? []) {
    try {
      // For v1, only the configured EMAIL_TO inbox receives mail. When more
      // users come online, swap to `p.email` (or a per-user notify column).
      const result = await sendDailyDigest({
        userId: p.id,
        to: env.EMAIL_TO,
        tz: p.timezone,
      });
      results.push({
        user_id: p.id,
        sent: result.sent,
        reason: result.sent ? undefined : result.reason,
      });
    } catch (err) {
      console.error(`[cron] failed for user=${p.id}`, err);
      results.push({
        user_id: p.id,
        sent: false,
        reason: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}
