"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  completeTask,
  createTask,
  deleteTask,
  rescheduleTask,
  snoozeTask,
  updateTask,
} from "@/lib/tasks/mutations";
import { parseTaskMessage } from "@/lib/telegram/parse";
import { DEFAULT_TZ } from "@/lib/time";

async function authedClient() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  return { supabase, userId: user.id, tz: profile?.timezone ?? DEFAULT_TZ };
}

const PrioritySchema = z.enum(["MEDIUM", "HIGH", "ULTRA"]);

const FreeTextSchema = z.object({
  text: z.string().min(1).max(2000),
});

export async function createTaskFromText(formData: FormData) {
  const { supabase, userId, tz } = await authedClient();
  const parsed = FreeTextSchema.parse({ text: formData.get("text") });

  const result = await parseTaskMessage(parsed.text, tz);
  await createTask(supabase, userId, {
    title: result.title,
    notes: result.notes,
    priority: result.priority,
    due_at: result.due_at,
    is_all_day: result.is_all_day,
    recurrence_rule: result.recurrence_rule,
    source: "web",
    raw_message: parsed.text,
  });
  revalidatePath("/dashboard");
}

const StructuredSchema = z.object({
  title: z.string().min(1).max(500),
  notes: z.string().max(5000).optional().nullable(),
  priority: PrioritySchema,
  due_at: z.string().datetime().optional().nullable(),
  is_all_day: z.boolean().optional(),
});

export async function createTaskStructured(input: z.infer<typeof StructuredSchema>) {
  const { supabase, userId } = await authedClient();
  const data = StructuredSchema.parse(input);
  await createTask(supabase, userId, {
    title: data.title,
    notes: data.notes ?? null,
    priority: data.priority,
    due_at: data.due_at ?? null,
    is_all_day: data.is_all_day ?? false,
    source: "web",
  });
  revalidatePath("/dashboard");
}

export async function updateTaskAction(input: {
  id: string;
  title: string;
  notes: string | null;
  priority: "MEDIUM" | "HIGH" | "ULTRA";
  due_at: string | null;
  is_all_day: boolean;
}) {
  const { supabase, userId } = await authedClient();
  await updateTask(supabase, userId, input.id, {
    title: input.title,
    notes: input.notes,
    priority: input.priority,
    due_at: input.due_at,
    is_all_day: input.is_all_day,
  });
  revalidatePath("/dashboard");
}

export async function completeTaskAction(taskId: string) {
  const { supabase, userId } = await authedClient();
  await completeTask(supabase, userId, taskId);
  revalidatePath("/dashboard");
}

export async function snoozeTaskAction(
  taskId: string,
  duration: "1d" | "3d" | "1w"
) {
  const { supabase, userId, tz } = await authedClient();
  await snoozeTask(supabase, userId, taskId, duration, tz);
  revalidatePath("/dashboard");
}

export async function rescheduleTaskAction(taskId: string, due_at: string | null) {
  const { supabase, userId } = await authedClient();
  await rescheduleTask(supabase, userId, taskId, due_at);
  revalidatePath("/dashboard");
}

export async function deleteTaskAction(taskId: string) {
  const { supabase, userId } = await authedClient();
  await deleteTask(supabase, userId, taskId);
  revalidatePath("/dashboard");
}

function randomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
  let out = "";
  const buf = new Uint8Array(8);
  crypto.getRandomValues(buf);
  for (let i = 0; i < 8; i++) out += alphabet[buf[i]! % alphabet.length];
  return out;
}

export async function generateLinkCode(): Promise<{ code: string; expires_at: string }> {
  const { supabase, userId } = await authedClient();
  const code = randomCode();
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error } = await supabase.from("link_codes").insert({
    code,
    user_id: userId,
    expires_at: expires,
  });
  if (error) throw error;
  return { code, expires_at: expires };
}
