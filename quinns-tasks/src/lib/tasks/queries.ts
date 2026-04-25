import "server-only";

import type { AppSupabaseClient } from "@/lib/supabase/types";
import { dayBoundsUTC, weekAheadBoundsUTC } from "@/lib/time";
import type { Task } from "@/types/db";

export type TaskBucket = {
  overdue: Task[];
  today: Task[];
  thisWeek: Task[];
  someday: Task[];
};

const PRIORITY_ORDER: Record<Task["priority"], number> = {
  ULTRA: 0,
  HIGH: 1,
  MEDIUM: 2,
};

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (p !== 0) return p;
    if (a.due_at && b.due_at) return a.due_at.localeCompare(b.due_at);
    if (a.due_at) return -1;
    if (b.due_at) return 1;
    return a.created_at.localeCompare(b.created_at);
  });
}

/**
 * Build the four buckets for the daily digest (and the dashboard tabs) for a
 * single user. Filters by `user_id` so it works with both the anon SSR client
 * (RLS will also enforce this) and the service-role admin client (RLS bypass —
 * the explicit filter is the only thing keeping users isolated).
 */
export async function buildDailyDigest(
  supabase: AppSupabaseClient,
  userId: string,
  tz: string,
  now: Date = new Date()
): Promise<TaskBucket> {
  const day = dayBoundsUTC(now, tz);
  const week = weekAheadBoundsUTC(now, tz);

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .in("status", ["OPEN", "SNOOZED"])
    .order("priority", { ascending: true })
    .order("due_at", { ascending: true, nullsFirst: false });

  if (error) throw error;
  const tasks = (data ?? []) as Task[];

  const overdue: Task[] = [];
  const today: Task[] = [];
  const thisWeek: Task[] = [];
  const someday: Task[] = [];

  const nowIso = now.toISOString();
  const dayStart = day.startUTC.toISOString();
  const dayEnd = day.endUTC.toISOString();
  const weekStart = week.startUTC.toISOString();
  const weekEnd = week.endUTC.toISOString();

  for (const t of tasks) {
    // Snoozed-into-the-future tasks don't appear at all yet.
    if (t.snoozed_until && t.snoozed_until > nowIso) continue;

    if (!t.due_at) {
      someday.push(t);
      continue;
    }
    if (t.due_at < dayStart) {
      overdue.push(t);
    } else if (t.due_at <= dayEnd) {
      today.push(t);
    } else if (t.due_at >= weekStart && t.due_at <= weekEnd) {
      thisWeek.push(t);
    } else {
      // farther out — also "someday-ish" in the digest sense
      someday.push(t);
    }
  }

  return {
    overdue: sortTasks(overdue),
    today: sortTasks(today),
    thisWeek: sortTasks(thisWeek),
    someday: sortTasks(someday).slice(0, 10),
  };
}

export async function listAllTasks(
  supabase: AppSupabaseClient,
  userId: string
): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Task[];
}
