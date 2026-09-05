import "server-only";

import { createElement } from "react";
import { Resend } from "resend";
import { formatInTimeZone } from "date-fns-tz";

import DailyDigest from "@/../emails/DailyDigest";
import { serverEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildDailyDigest } from "@/lib/tasks/queries";
import { DEFAULT_TZ } from "@/lib/time";

export type SendDigestResult =
  | { sent: true; messageId?: string; counts: Record<string, number> }
  | { sent: false; reason: "empty" | "no_recipient" };

/**
 * Builds + sends one daily digest. The cron route calls this once per
 * profile. Returns `{ sent: false, reason: "empty" }` when there's nothing
 * to say so we don't waste Resend quota.
 */
export async function sendDailyDigest(opts: {
  userId: string;
  to?: string | null;
  tz?: string;
  now?: Date;
}): Promise<SendDigestResult> {
  const env = serverEnv();
  const tz = opts.tz ?? DEFAULT_TZ;
  const now = opts.now ?? new Date();
  // Default-and-only recipient for v1: the EMAIL_TO env var. When Kelly comes
  // online, replace with `opts.to ?? profile.email` after wiring in a per-user
  // notify-email column.
  const to = opts.to ?? env.EMAIL_TO;
  if (!to) return { sent: false, reason: "no_recipient" };

  const supabase = createSupabaseAdminClient();
  const buckets = await buildDailyDigest(supabase, opts.userId, tz, now);
  // The digest deliberately caps someday at 10 rows so the email stays
  // scannable; the dashboard and /long Telegram command render the full list.
  const somedayForEmail = buckets.someday.slice(0, 10);

  const counts = {
    overdue: buckets.overdue.length,
    today: buckets.today.length,
    thisWeek: buckets.thisWeek.length,
    someday: somedayForEmail.length,
  };
  const total = counts.overdue + counts.today + counts.thisWeek + counts.someday;
  if (total === 0) {
    console.log(`[digest] user=${opts.userId} skipped (empty)`);
    return { sent: false, reason: "empty" };
  }

  const todayLabel = formatInTimeZone(now, tz, "EEEE, MMMM d, yyyy");
  const subjectBits: string[] = [];
  if (counts.overdue > 0) subjectBits.push(`${counts.overdue} overdue`);
  if (counts.today > 0) subjectBits.push(`${counts.today} today`);
  if (counts.thisWeek > 0) subjectBits.push(`${counts.thisWeek} this week`);
  const subject = `Quinn's Tasks · ${todayLabel} · ${subjectBits.join(" · ") || "long-term"}`;

  const resend = new Resend(env.RESEND_API_KEY);
  const result = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: [to],
    subject,
    react: createElement(DailyDigest, {
      greeting: "Good morning, Quinn.",
      todayLabel,
      tz,
      overdue: buckets.overdue,
      today: buckets.today,
      thisWeek: buckets.thisWeek,
      someday: somedayForEmail,
    }),
  });
  if (result.error) {
    console.error("[digest] resend error", result.error);
    throw new Error(result.error.message);
  }
  console.log(`[digest] user=${opts.userId} sent id=${result.data?.id}`);
  return { sent: true, messageId: result.data?.id, counts };
}
