import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import * as chrono from "chrono-node";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { z } from "zod";

import { serverEnv } from "@/lib/env";
import { fromTz, DEFAULT_TZ } from "@/lib/time";
import type { TaskPriority } from "@/types/db";

/**
 * Build a Date whose LOCAL components read as the user's wall clock in `tz`.
 * chrono-node interprets its `ref` date via local getters (getHours, etc.),
 * so on Vercel (UTC) an unadjusted `new Date()` makes "today"/"tomorrow" flip
 * a day early for the evening in CT. This gives chrono a ref anchored to tz.
 */
function tzAnchoredRef(now: Date, tz: string): Date {
  const zoned = toZonedTime(now, tz);
  return new Date(
    zoned.getUTCFullYear(),
    zoned.getUTCMonth(),
    zoned.getUTCDate(),
    zoned.getUTCHours(),
    zoned.getUTCMinutes(),
    zoned.getUTCSeconds()
  );
}

const ToolOutputSchema = z.object({
  title: z.string().min(1).max(500),
  priority: z.enum(["ULTRA", "HIGH", "MEDIUM"]),
  due_iso: z.string().nullable(),
  is_all_day: z.boolean(),
  recurrence_rule: z.string().nullable(),
  notes: z.string().nullable(),
});

export type ParsedTask = {
  title: string;
  priority: TaskPriority;
  due_at: string | null;
  is_all_day: boolean;
  recurrence_rule: string | null;
  notes: string | null;
  source: "ai" | "fallback";
};

const TOOL_NAME = "record_task";

const TOOL_INPUT_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "Short imperative title for the task (5-12 words). Strip the priority and date hints.",
    },
    priority: {
      type: "string",
      enum: ["ULTRA", "HIGH", "MEDIUM"],
      description:
        "ULTRA = 'ultra important' / 'critical' / 'top priority'. HIGH = 'high', 'urgent', 'asap'. Default MEDIUM.",
    },
    due_iso: {
      type: ["string", "null"],
      description:
        "ISO-8601 datetime with offset, in the user's timezone, OR null for someday/long-term tasks (no specific date).",
    },
    is_all_day: {
      type: "boolean",
      description:
        "True if the task has a date but no specific time (e.g. 'tomorrow', 'on Friday').",
    },
    recurrence_rule: {
      type: ["string", "null"],
      description:
        "iCalendar RRULE string if the user said 'every Monday', 'weekly', etc. Otherwise null.",
    },
    notes: {
      type: ["string", "null"],
      description: "Any extra detail that didn't fit in the title. Usually null.",
    },
  },
  required: ["title", "priority", "due_iso", "is_all_day", "recurrence_rule", "notes"],
  additionalProperties: false,
} as const;

/**
 * Parse a free-form attorney message into a structured task. Tries Claude
 * Haiku 4.5 with strict tool-use first; falls back to chrono-node + regex
 * priority detection on any failure.
 */
export async function parseTaskMessage(
  text: string,
  tz: string = DEFAULT_TZ,
  now: Date = new Date()
): Promise<ParsedTask> {
  try {
    return await parseWithClaude(text, tz, now);
  } catch (err) {
    console.error("[parse] Claude failed, falling back:", err);
    return parseWithChrono(text, tz, now);
  }
}

async function parseWithClaude(
  text: string,
  tz: string,
  now: Date
): Promise<ParsedTask> {
  const env = serverEnv();
  const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const nowFmt = formatInTimeZone(now, tz, "EEEE, MMMM d yyyy, h:mm a zzz");

  const response = await anthropic.messages.create({
    model: env.ANTHROPIC_MODEL,
    max_tokens: 1024,
    system: `You are extracting a single task from a Tennessee attorney's quick Telegram message.
Right now it is ${nowFmt}. The user's timezone is ${tz}.
Map "ultra important" / "critical" / "top priority" → ULTRA;
"high", "urgent", "asap" → HIGH; otherwise MEDIUM.
If the user says "someday", "long-term", "eventually", "no rush", or there is no date hint at all, set due_iso to null.
For relative dates ("tomorrow", "next Monday", "Friday"), resolve to the correct calendar date in the user's timezone.
If the user gives only a date and no time, set is_all_day=true and choose 9:00 AM as a placeholder time.`,
    tools: [
      {
        name: TOOL_NAME,
        description:
          "Record a single task extracted from the user's message.",
        input_schema: TOOL_INPUT_SCHEMA as Anthropic.Messages.Tool.InputSchema,
      },
    ],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages: [{ role: "user", content: text }],
  });

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new Error("No tool_use block in Claude response");
  }

  const input = ToolOutputSchema.parse(block.input);

  return {
    title: input.title,
    priority: input.priority,
    due_at: input.due_iso ? new Date(input.due_iso).toISOString() : null,
    is_all_day: input.is_all_day,
    recurrence_rule: input.recurrence_rule,
    notes: input.notes,
    source: "ai",
  };
}

function detectPriority(text: string): TaskPriority {
  if (/\b(ultra\s*important|critical|top\s*priority)\b/i.test(text)) return "ULTRA";
  if (/\b(high|urgent|asap|important)\b/i.test(text)) return "HIGH";
  return "MEDIUM";
}

function detectSomeday(text: string): boolean {
  return /\b(someday|long[- ]term|eventually|no rush|no deadline)\b/i.test(text);
}

function stripNoise(title: string): string {
  return title
    .replace(/\b(ultra\s*important|critical|top\s*priority|high|urgent|asap|important)[\s:,-]*/gi, "")
    .replace(/\b(someday|long[- ]term|eventually|no rush|no deadline)[\s:,-]*/gi, "")
    .replace(/\b(remind me to|reminder|please|pls)[\s:,-]*/gi, "")
    .replace(/^\s*[-:•]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseWithChrono(
  text: string,
  tz: string,
  now: Date
): ParsedTask {
  const priority = detectPriority(text);
  const someday = detectSomeday(text);

  if (someday) {
    return {
      title: stripNoise(text) || text.trim(),
      priority,
      due_at: null,
      is_all_day: false,
      recurrence_rule: null,
      notes: null,
      source: "fallback",
    };
  }

  const ref = tzAnchoredRef(now, tz);
  const results = chrono.parse(text, ref, { forwardDate: true });
  const first = results[0];
  if (!first) {
    return {
      title: stripNoise(text) || text.trim(),
      priority,
      due_at: null,
      is_all_day: false,
      recurrence_rule: null,
      notes: null,
      source: "fallback",
    };
  }

  const hasTime = first.start.isCertain("hour");
  const wallClock = first.start.date();
  // chrono's result Date has LOCAL components representing the intended wall
  // time (since we passed it a tz-anchored ref). Rebuild a local Date with
  // the same y/m/d and a 9 AM default when the message had no time-of-day,
  // then re-anchor to `tz` for storage as UTC.
  const asZoned = new Date(
    wallClock.getFullYear(),
    wallClock.getMonth(),
    wallClock.getDate(),
    hasTime ? wallClock.getHours() : 9,
    hasTime ? wallClock.getMinutes() : 0
  );
  const due = fromTz(asZoned, tz);

  const matched = first.text;
  const titleRaw = text.replace(matched, " ").trim();
  const title = stripNoise(titleRaw) || stripNoise(text) || text.trim();

  return {
    title,
    priority,
    due_at: due.toISOString(),
    is_all_day: !hasTime,
    recurrence_rule: null,
    notes: null,
    source: "fallback",
  };
}
