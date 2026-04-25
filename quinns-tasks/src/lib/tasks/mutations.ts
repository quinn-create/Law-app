import "server-only";

import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { Task, TaskInsert, TaskUpdate } from "@/types/db";

export type CreateTaskInput = {
  title: string;
  notes?: string | null;
  priority?: Task["priority"];
  due_at?: string | null;
  is_all_day?: boolean;
  recurrence_rule?: string | null;
  source?: "telegram" | "web";
  raw_message?: string | null;
};

export async function createTask(
  supabase: AppSupabaseClient,
  userId: string,
  input: CreateTaskInput
): Promise<Task> {
  const insert: TaskInsert = {
    user_id: userId,
    title: input.title.trim(),
    notes: input.notes ?? null,
    priority: input.priority ?? "MEDIUM",
    due_at: input.due_at ?? null,
    is_all_day: input.is_all_day ?? false,
    recurrence_rule: input.recurrence_rule ?? null,
    source: input.source ?? "web",
    raw_message: input.raw_message ?? null,
  };
  const { data, error } = await supabase
    .from("tasks")
    .insert(insert)
    .select("*")
    .single();
  if (error) throw error;
  return data as Task;
}

export async function updateTask(
  supabase: AppSupabaseClient,
  userId: string,
  taskId: string,
  patch: TaskUpdate
): Promise<Task> {
  const { data, error } = await supabase
    .from("tasks")
    .update(patch)
    .eq("id", taskId)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw error;
  return data as Task;
}

export async function completeTask(
  supabase: AppSupabaseClient,
  userId: string,
  taskId: string
) {
  return updateTask(supabase, userId, taskId, {
    status: "DONE",
    completed_at: new Date().toISOString(),
  });
}

export async function snoozeTask(
  supabase: AppSupabaseClient,
  userId: string,
  taskId: string,
  duration: "1d" | "3d" | "1w"
) {
  const ms = { "1d": 1, "3d": 3, "1w": 7 }[duration] * 24 * 60 * 60 * 1000;
  const target = new Date(Date.now() + ms).toISOString();
  return updateTask(supabase, userId, taskId, {
    status: "SNOOZED",
    snoozed_until: target,
    due_at: target,
  });
}

export async function rescheduleTask(
  supabase: AppSupabaseClient,
  userId: string,
  taskId: string,
  due_at: string | null
) {
  return updateTask(supabase, userId, taskId, {
    due_at,
    status: "OPEN",
    snoozed_until: null,
  });
}

export async function deleteTask(
  supabase: AppSupabaseClient,
  userId: string,
  taskId: string
) {
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", userId);
  if (error) throw error;
}
