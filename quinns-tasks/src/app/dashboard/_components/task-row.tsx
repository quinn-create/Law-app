"use client";

import { useState, useTransition } from "react";
import { Calendar, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatCT } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/db";

import {
  completeTaskAction,
  deleteTaskAction,
  snoozeTaskAction,
} from "../actions";
import { EditTaskDialog } from "./edit-task-dialog";
import { PriorityBadge } from "./priority-badge";

export function TaskRow({ task, tz }: { task: Task; tz: string }) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);

  const overdue =
    task.due_at &&
    task.status === "OPEN" &&
    new Date(task.due_at).getTime() < Date.now();

  function run(label: string, fn: () => Promise<unknown>) {
    startTransition(async () => {
      try {
        await fn();
        toast.success(label);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  return (
    <>
      <div
        className={cn(
          "flex items-start gap-3 rounded-md border bg-card p-3 transition-colors",
          task.status === "DONE" && "opacity-60",
          overdue && "border-red-200"
        )}
      >
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={task.priority} />
            <span
              className={cn(
                "text-sm font-medium leading-tight",
                task.status === "DONE" && "line-through"
              )}
            >
              {task.title}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {task.due_at ? (
              <span className={cn("inline-flex items-center gap-1", overdue && "text-red-600")}>
                <Calendar className="h-3 w-3" />
                {formatCT(
                  task.due_at,
                  tz,
                  task.is_all_day ? "EEE MMM d" : "EEE MMM d, h:mm a"
                )}
              </span>
            ) : (
              <span className="italic">someday</span>
            )}
            {task.status === "SNOOZED" && task.snoozed_until && (
              <span>💤 until {formatCT(task.snoozed_until, tz, "MMM d")}</span>
            )}
            {task.notes && <span className="line-clamp-1">📝 {task.notes}</span>}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={pending || task.status === "DONE"}
            onClick={() => run("Done", () => completeTaskAction(task.id))}
          >
            ✅ Done
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" disabled={pending}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Snooze</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => run("Snoozed 1 day", () => snoozeTaskAction(task.id, "1d"))}
              >
                💤 1 day
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => run("Snoozed 3 days", () => snoozeTaskAction(task.id, "3d"))}
              >
                💤 3 days
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => run("Snoozed 1 week", () => snoozeTaskAction(task.id, "1w"))}
              >
                💤 1 week
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setEditing(true)}>
                ✏️ Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-red-600 focus:text-red-600"
                onClick={() =>
                  run("Deleted", () => deleteTaskAction(task.id))
                }
              >
                🗑 Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <EditTaskDialog
        task={task}
        tz={tz}
        open={editing}
        onOpenChange={setEditing}
      />
    </>
  );
}
