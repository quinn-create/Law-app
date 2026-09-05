import { cn } from "@/lib/utils";
import type { TaskPriority } from "@/types/db";

const STYLES: Record<TaskPriority, string> = {
  ULTRA: "bg-red-100 text-red-800 border-red-200",
  HIGH: "bg-orange-100 text-orange-800 border-orange-200",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
};

const LABELS: Record<TaskPriority, string> = {
  ULTRA: "ULTRA IMPORTANT",
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide",
        STYLES[priority],
        className
      )}
    >
      {LABELS[priority]}
    </span>
  );
}
