import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildDailyDigest, listAllTasks } from "@/lib/tasks/queries";
import { DEFAULT_TZ } from "@/lib/time";

import { AddTaskForm } from "./_components/add-task-form";
import { TaskList } from "./_components/task-list";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TZ;

  const [buckets, all] = await Promise.all([
    buildDailyDigest(supabase, user.id, tz),
    listAllTasks(supabase, user.id),
  ]);

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add task</CardTitle>
        </CardHeader>
        <CardContent>
          <AddTaskForm />
        </CardContent>
      </Card>

      <TaskList buckets={buckets} all={all} tz={tz} />
    </div>
  );
}
