import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { AddTaskForm } from "../_components/add-task-form";

export default function NewTaskPage() {
  return (
    <div className="mx-auto max-w-xl">
      <Card>
        <CardHeader>
          <CardTitle>Add a task</CardTitle>
          <CardDescription>
            Type the way you&apos;d text the bot. I&apos;ll parse priority, dates, and recurrence.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddTaskForm />
        </CardContent>
      </Card>
    </div>
  );
}
