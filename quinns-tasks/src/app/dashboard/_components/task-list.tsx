"use client";

import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TaskBucket } from "@/lib/tasks/queries";
import type { Task, TaskPriority, TaskStatus } from "@/types/db";

import { TaskRow } from "./task-row";

type Props = {
  buckets: TaskBucket;
  all: Task[];
  tz: string;
};

const PRIORITY_OPTIONS: Array<{ value: TaskPriority | "ALL"; label: string }> = [
  { value: "ALL", label: "All priorities" },
  { value: "ULTRA", label: "ULTRA only" },
  { value: "HIGH", label: "HIGH only" },
  { value: "MEDIUM", label: "MEDIUM only" },
];

const STATUS_OPTIONS: Array<{ value: TaskStatus | "ALL" | "ACTIVE"; label: string }> = [
  { value: "ACTIVE", label: "Active (open + snoozed)" },
  { value: "OPEN", label: "Open only" },
  { value: "SNOOZED", label: "Snoozed only" },
  { value: "DONE", label: "Done" },
  { value: "ALL", label: "All statuses" },
];

export function TaskList({ buckets, all, tz }: Props) {
  const [priority, setPriority] = useState<TaskPriority | "ALL">("ALL");
  const [status, setStatus] = useState<TaskStatus | "ALL" | "ACTIVE">("ACTIVE");
  const [search, setSearch] = useState("");

  const filteredAll = useMemo(() => {
    return all.filter((t) => {
      if (priority !== "ALL" && t.priority !== priority) return false;
      if (status === "ACTIVE") {
        if (t.status !== "OPEN" && t.status !== "SNOOZED") return false;
      } else if (status !== "ALL" && t.status !== status) return false;
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [all, priority, status, search]);

  const tabs = [
    { key: "today", label: `⚡ Today (${buckets.today.length})`, items: buckets.today },
    {
      key: "week",
      label: `📅 This Week (${buckets.thisWeek.length})`,
      items: buckets.thisWeek,
    },
    {
      key: "overdue",
      label: `🔥 Overdue (${buckets.overdue.length})`,
      items: buckets.overdue,
    },
    {
      key: "long",
      label: `🗂 Long-term (${buckets.someday.length})`,
      items: buckets.someday,
    },
    { key: "all", label: `All (${filteredAll.length})`, items: filteredAll },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-[200px]">
          <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority | "ALL")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITY_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-[220px]">
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as TaskStatus | "ALL" | "ACTIVE")}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="today">
        <TabsList className="flex flex-wrap">
          {tabs.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => (
          <TabsContent key={t.key} value={t.key}>
            <Bucket items={t.items} tz={tz} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function Bucket({ items, tz }: { items: readonly Task[]; tz: string }) {
  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
        Nothing here. 🎉
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {items.map((task) => (
        <TaskRow key={task.id} task={task} tz={tz} />
      ))}
    </div>
  );
}
