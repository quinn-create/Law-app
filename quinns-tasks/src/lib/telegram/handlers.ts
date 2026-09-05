import "server-only";

import type { Bot, CommandContext, Context } from "grammy";
import { InlineKeyboard } from "grammy";

import { serverEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  completeTask,
  createTask,
  deleteTask,
  snoozeTask,
} from "@/lib/tasks/mutations";
import { buildDailyDigest } from "@/lib/tasks/queries";
import { formatCT, DEFAULT_TZ } from "@/lib/time";
import { parseTaskMessage } from "@/lib/telegram/parse";
import type { Task } from "@/types/db";

function priorityEmoji(p: Task["priority"]): string {
  if (p === "ULTRA") return "🚨";
  if (p === "HIGH") return "⚡";
  return "•";
}

function priorityLabel(p: Task["priority"]): string {
  if (p === "ULTRA") return "ULTRA IMPORTANT";
  return p;
}

function formatTaskLine(task: Task, tz: string): string {
  const head = `${priorityEmoji(task.priority)} <b>${escapeHtml(task.title)}</b>`;
  const due = task.due_at
    ? `\n   📅 ${escapeHtml(formatCT(task.due_at, tz, task.is_all_day ? "EEE MMM d" : "EEE MMM d, h:mm a zzz"))}`
    : "\n   🗂 someday";
  return head + due;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function taskKeyboard(taskId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("✅ Done", `task:done:${taskId}`)
    .text("💤 1d", `task:snooze1d:${taskId}`)
    .text("💤 1w", `task:snooze1w:${taskId}`)
    .row()
    .text("🗑 Delete", `task:delete:${taskId}`);
}

async function lookupUserId(
  telegramUserId: number
): Promise<{ userId: string; tz: string } | null> {
  const supabase = createSupabaseAdminClient();
  const { data: link } = await supabase
    .from("telegram_links")
    .select("user_id")
    .eq("telegram_user_id", telegramUserId)
    .maybeSingle();
  if (!link) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", link.user_id)
    .maybeSingle();
  return {
    userId: link.user_id,
    tz: profile?.timezone ?? DEFAULT_TZ,
  };
}

function isWhitelisted(telegramUserId: number | undefined): boolean {
  if (!telegramUserId) return false;
  const env = serverEnv();
  return env.ALLOWED_TELEGRAM_USER_IDS.includes(telegramUserId);
}

async function requireLink(
  ctx: Context
): Promise<{ userId: string; tz: string } | null> {
  if (!ctx.from) return null;
  const link = await lookupUserId(ctx.from.id);
  if (!link) {
    await ctx.reply(
      "You're whitelisted but not yet linked to a dashboard account.\n\n" +
        "On the web dashboard, go to <b>Settings → Generate Telegram link code</b>, " +
        "then send me <code>/link YOUR_CODE</code>.",
      { parse_mode: "HTML" }
    );
    return null;
  }
  return link;
}

export function registerHandlers(bot: Bot) {
  // Global guard: anyone not on the whitelist gets a polite refusal,
  // unless they are using /link (which is how a new whitelisted user
  // initially proves who they are on the dashboard).
  bot.use(async (ctx, next) => {
    if (!ctx.from) {
      await next();
      return;
    }
    if (isWhitelisted(ctx.from.id)) {
      await next();
      return;
    }
    console.warn(
      `[telegram] rejected non-whitelisted user_id=${ctx.from.id} username=${ctx.from.username ?? "(none)"}`
    );
    await ctx.reply("This bot is private.");
  });

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "👋 Hi Quinn. I'm your tasks bot.\n\n" +
        "First, on the dashboard go to <b>Settings → Generate Telegram link code</b>, " +
        "then send me <code>/link YOUR_CODE</code>.\n\n" +
        "After that, just text me what you need to do — I'll capture it.",
      { parse_mode: "HTML" }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      [
        "<b>Commands</b>",
        "/today — today's open tasks",
        "/list — next 7 days",
        "/long — someday / long-term",
        "/done &lt;n&gt; — mark task complete",
        "/snooze &lt;n&gt; 1d|3d|1w — snooze a task",
        "/del &lt;n&gt; — delete a task",
        "/link &lt;code&gt; — connect to your dashboard",
        "",
        "Or just text me a task in plain English. I understand priorities " +
          '("ultra important", "urgent") and dates ("tomorrow at 3pm", "Friday").',
      ].join("\n"),
      { parse_mode: "HTML" }
    );
  });

  bot.command("link", linkHandler);
  bot.command("today", todayHandler);
  bot.command("list", upcomingHandler);
  bot.command("upcoming", upcomingHandler);
  bot.command("long", longHandler);
  bot.command("done", numberedActionHandler("done"));
  bot.command("snooze", snoozeCommandHandler);
  bot.command("del", numberedActionHandler("delete"));

  bot.callbackQuery(/^task:(done|snooze1d|snooze1w|delete):([0-9a-fA-F-]+)$/, async (ctx) => {
    const link = await requireLink(ctx);
    if (!link) {
      await ctx.answerCallbackQuery({ text: "Not linked.", show_alert: true });
      return;
    }
    const action = ctx.match[1]!;
    const taskId = ctx.match[2]!;
    const supabase = createSupabaseAdminClient();
    try {
      if (action === "done") {
        await completeTask(supabase, link.userId, taskId);
        await ctx.answerCallbackQuery({ text: "Done ✅" });
        await ctx.editMessageText(
          (ctx.callbackQuery.message?.text ?? "Task") + "\n\n✅ Completed",
          { parse_mode: "HTML" }
        );
      } else if (action === "snooze1d") {
        await snoozeTask(supabase, link.userId, taskId, "1d", link.tz);
        await ctx.answerCallbackQuery({ text: "Snoozed 1 day 💤" });
      } else if (action === "snooze1w") {
        await snoozeTask(supabase, link.userId, taskId, "1w", link.tz);
        await ctx.answerCallbackQuery({ text: "Snoozed 1 week 💤" });
      } else if (action === "delete") {
        await deleteTask(supabase, link.userId, taskId);
        await ctx.answerCallbackQuery({ text: "Deleted 🗑" });
        await ctx.editMessageText("🗑 Deleted.");
      }
    } catch (err) {
      console.error("[telegram] callback error", err);
      await ctx.answerCallbackQuery({ text: "Something went wrong.", show_alert: true });
    }
  });

  // Anything else that isn't a command is treated as a new task.
  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return; // unknown command
    const link = await requireLink(ctx);
    if (!link) return;

    const text = ctx.message.text;
    await ctx.replyWithChatAction("typing");

    const parsed = await parseTaskMessage(text, link.tz);
    const supabase = createSupabaseAdminClient();
    const task = await createTask(supabase, link.userId, {
      title: parsed.title,
      notes: parsed.notes,
      priority: parsed.priority,
      due_at: parsed.due_at,
      is_all_day: parsed.is_all_day,
      recurrence_rule: parsed.recurrence_rule,
      source: "telegram",
      raw_message: text,
    });

    const dueLine = task.due_at
      ? `📅 <b>Due:</b> ${escapeHtml(formatCT(task.due_at, link.tz, task.is_all_day ? "EEE MMM d" : "EEE MMM d, h:mm a zzz"))}`
      : "🗂 <b>Someday</b> (no due date)";

    const reply =
      `Got it.\n\n` +
      `${priorityEmoji(task.priority)} <b>${escapeHtml(task.title)}</b>\n` +
      `<b>Priority:</b> ${priorityLabel(task.priority)}\n` +
      dueLine +
      (parsed.source === "fallback"
        ? "\n\n<i>(parsed locally — Claude was unreachable)</i>"
        : "");

    await ctx.reply(reply, {
      parse_mode: "HTML",
      reply_markup: taskKeyboard(task.id),
    });
  });
}

async function linkHandler(ctx: CommandContext<Context>) {
  const code = ctx.match?.trim();
  if (!code) {
    await ctx.reply(
      "Usage: <code>/link YOUR_CODE</code> — generate a code on the dashboard's Settings page.",
      { parse_mode: "HTML" }
    );
    return;
  }
  if (!ctx.from) return;

  const supabase = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const { data: row, error } = await supabase
    .from("link_codes")
    .select("code,user_id,expires_at,used_at")
    .eq("code", code)
    .maybeSingle();
  if (error) {
    console.error("[telegram] link lookup error", error);
    await ctx.reply("Couldn't verify that code right now. Try again in a bit.");
    return;
  }
  if (!row) {
    await ctx.reply("That code isn't valid. Generate a new one on the dashboard.");
    return;
  }
  if (row.used_at) {
    await ctx.reply("That code was already used. Generate a fresh one.");
    return;
  }
  if (row.expires_at <= nowIso) {
    await ctx.reply("That code has expired. Generate a new one (codes last 10 min).");
    return;
  }

  const upsert = await supabase.from("telegram_links").upsert(
    {
      telegram_user_id: ctx.from.id,
      user_id: row.user_id,
      telegram_username: ctx.from.username ?? null,
    },
    { onConflict: "telegram_user_id" }
  );
  if (upsert.error) {
    console.error("[telegram] link upsert error", upsert.error);
    await ctx.reply("Couldn't save the link. Try again.");
    return;
  }
  await supabase
    .from("link_codes")
    .update({ used_at: nowIso })
    .eq("code", code);

  await ctx.reply("Linked ✅ — every message you send me will now create a task on your dashboard.");
}

async function todayHandler(ctx: Context) {
  const link = await requireLink(ctx);
  if (!link) return;
  const supabase = createSupabaseAdminClient();
  const buckets = await buildDailyDigest(supabase, link.userId, link.tz);
  if (buckets.today.length === 0 && buckets.overdue.length === 0) {
    await ctx.reply("Nothing on the docket for today. 🎉");
    return;
  }
  const lines: string[] = [];
  if (buckets.overdue.length) {
    lines.push("<b>🔥 Overdue</b>");
    buckets.overdue.forEach((t, i) =>
      lines.push(`${i + 1}. ${formatTaskLine(t, link.tz)}`)
    );
  }
  if (buckets.today.length) {
    if (lines.length) lines.push("");
    lines.push("<b>⚡ Today</b>");
    buckets.today.forEach((t, i) =>
      lines.push(`${buckets.overdue.length + i + 1}. ${formatTaskLine(t, link.tz)}`)
    );
  }
  await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
}

async function upcomingHandler(ctx: Context) {
  const link = await requireLink(ctx);
  if (!link) return;
  const supabase = createSupabaseAdminClient();
  const buckets = await buildDailyDigest(supabase, link.userId, link.tz);
  const merged = [...buckets.overdue, ...buckets.today, ...buckets.thisWeek];
  if (!merged.length) {
    await ctx.reply("Nothing in the next 7 days.");
    return;
  }
  const lines = ["<b>📅 Next 7 days</b>"];
  merged.forEach((t, i) => lines.push(`${i + 1}. ${formatTaskLine(t, link.tz)}`));
  await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
}

async function longHandler(ctx: Context) {
  const link = await requireLink(ctx);
  if (!link) return;
  const supabase = createSupabaseAdminClient();
  const buckets = await buildDailyDigest(supabase, link.userId, link.tz);
  if (!buckets.someday.length) {
    await ctx.reply("Long-term list is empty.");
    return;
  }
  const lines = ["<b>🗂 Someday / Long-term</b>"];
  buckets.someday.forEach((t, i) =>
    lines.push(`${i + 1}. ${formatTaskLine(t, link.tz)}`)
  );
  await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
}

/**
 * Build the numbered task list that /done, /del, /snooze operate on.
 * It MUST match the ordering the user just saw in /today so a number they
 * copy from that message picks the correct task: overdue first (in bucket
 * order), then today. The inline-keyboard buttons remain the canonical way
 * to act on any other task.
 */
async function buildActionList(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  tz: string
) {
  const buckets = await buildDailyDigest(supabase, userId, tz);
  return [...buckets.overdue, ...buckets.today];
}

/**
 * /done <n> and /del <n>. n is a 1-based index into the /today listing.
 */
function numberedActionHandler(action: "done" | "delete") {
  return async (ctx: CommandContext<Context>) => {
    const link = await requireLink(ctx);
    if (!link) return;
    const arg = ctx.match?.trim();
    const idx = arg ? parseInt(arg, 10) : NaN;
    if (!Number.isFinite(idx) || idx < 1) {
      await ctx.reply(
        `Usage: <code>/${action === "done" ? "done" : "del"} 1</code> — number refers to the list from /today.`,
        { parse_mode: "HTML" }
      );
      return;
    }
    const supabase = createSupabaseAdminClient();
    const list = await buildActionList(supabase, link.userId, link.tz);
    const target = list[idx - 1];
    if (!target) {
      await ctx.reply(`No task #${idx} in /today.`);
      return;
    }
    if (action === "done") {
      await completeTask(supabase, link.userId, target.id);
      await ctx.reply(`✅ Done: ${escapeHtml(target.title)}`, { parse_mode: "HTML" });
    } else {
      await deleteTask(supabase, link.userId, target.id);
      await ctx.reply(`🗑 Deleted: ${escapeHtml(target.title)}`, { parse_mode: "HTML" });
    }
  };
}

async function snoozeCommandHandler(ctx: CommandContext<Context>) {
  const link = await requireLink(ctx);
  if (!link) return;
  const arg = ctx.match?.trim() ?? "";
  const m = arg.match(/^(\d+)\s+(1d|3d|1w)$/);
  if (!m) {
    await ctx.reply(
      "Usage: <code>/snooze 1 1d|3d|1w</code> — number refers to the list from /today.",
      { parse_mode: "HTML" }
    );
    return;
  }
  const idx = parseInt(m[1]!, 10);
  const dur = m[2]! as "1d" | "3d" | "1w";
  const supabase = createSupabaseAdminClient();
  const list = await buildActionList(supabase, link.userId, link.tz);
  const target = list[idx - 1];
  if (!target) {
    await ctx.reply(`No task #${idx} in /today.`);
    return;
  }
  await snoozeTask(supabase, link.userId, target.id, dur, link.tz);
  await ctx.reply(`💤 Snoozed ${dur}: ${escapeHtml(target.title)}`, {
    parse_mode: "HTML",
  });
}
