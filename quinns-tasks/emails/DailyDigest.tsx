import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

import { formatCT } from "@/lib/time";
import type { Task, TaskPriority } from "@/types/db";

type Props = {
  greeting: string;
  todayLabel: string;
  tz: string;
  overdue: Task[];
  today: Task[];
  thisWeek: Task[];
  someday: Task[];
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  ULTRA: "ULTRA IMPORTANT",
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
};

const PRIORITY_COLOR: Record<TaskPriority, string> = {
  ULTRA: "#dc2626",
  HIGH: "#ea580c",
  MEDIUM: "#2563eb",
};

export default function DailyDigest({
  greeting,
  todayLabel,
  tz,
  overdue,
  today,
  thisWeek,
  someday,
}: Props) {
  const total = overdue.length + today.length + thisWeek.length + someday.length;

  return (
    <Html>
      <Head />
      <Preview>
        {total === 0
          ? "Nothing on the docket today."
          : `${overdue.length} overdue · ${today.length} today · ${thisWeek.length} this week`}
      </Preview>
      <Body style={body}>
        <Container style={container}>
          <Heading style={h1}>{greeting}</Heading>
          <Text style={subtle}>{todayLabel}</Text>

          <DigestSection title="🔥 Overdue" color="#dc2626" tasks={overdue} tz={tz} />
          <DigestSection title="⚡ Today" color="#111827" tasks={today} tz={tz} />
          <DigestSection title="📅 This Week" color="#111827" tasks={thisWeek} tz={tz} />
          <DigestSection title="🗂 Someday / Long-term" color="#6b7280" tasks={someday} tz={tz} />

          <Hr style={hr} />
          <Text style={footer}>
            Sent by Quinn&apos;s Tasks. Manage everything on the dashboard or text the bot.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

function DigestSection({
  title,
  color,
  tasks,
  tz,
}: {
  title: string;
  color: string;
  tasks: Task[];
  tz: string;
}) {
  if (tasks.length === 0) return null;
  return (
    <Section style={section}>
      <Heading as="h2" style={{ ...h2, color }}>
        {title} <span style={count}>({tasks.length})</span>
      </Heading>
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} tz={tz} />
      ))}
    </Section>
  );
}

function TaskItem({ task, tz }: { task: Task; tz: string }) {
  const due = task.due_at
    ? formatCT(task.due_at, tz, task.is_all_day ? "EEE MMM d" : "EEE MMM d, h:mm a")
    : null;
  return (
    <table
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      role="presentation"
      style={taskRow}
    >
      <tbody>
        <tr>
          <td style={taskBullet}>•</td>
          <td>
            <span
              style={{
                ...priorityChip,
                backgroundColor: `${PRIORITY_COLOR[task.priority]}1A`,
                color: PRIORITY_COLOR[task.priority],
              }}
            >
              {PRIORITY_LABEL[task.priority]}
            </span>
            <span style={taskTitle}> {task.title}</span>
            {due && <span style={taskMeta}> · {due}</span>}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

const body: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif",
  color: "#111827",
  padding: "24px 0",
};

const container: React.CSSProperties = {
  maxWidth: "640px",
  margin: "0 auto",
  backgroundColor: "#ffffff",
  borderRadius: "8px",
  padding: "32px",
};

const h1: React.CSSProperties = {
  fontSize: "22px",
  fontWeight: 700,
  margin: "0 0 4px 0",
};

const subtle: React.CSSProperties = {
  margin: "0 0 24px 0",
  color: "#6b7280",
  fontSize: "13px",
};

const section: React.CSSProperties = {
  marginBottom: "20px",
};

const h2: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  margin: "0 0 8px 0",
};

const count: React.CSSProperties = {
  color: "#9ca3af",
  fontWeight: 500,
};

const taskRow: React.CSSProperties = {
  marginBottom: "6px",
};

const taskBullet: React.CSSProperties = {
  width: "16px",
  verticalAlign: "top",
  color: "#9ca3af",
  fontSize: "14px",
  paddingTop: "2px",
};

const priorityChip: React.CSSProperties = {
  display: "inline-block",
  padding: "1px 8px",
  borderRadius: "999px",
  fontSize: "10px",
  fontWeight: 700,
  letterSpacing: "0.04em",
  marginRight: "6px",
};

const taskTitle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 500,
  color: "#111827",
};

const taskMeta: React.CSSProperties = {
  fontSize: "12px",
  color: "#6b7280",
};

const hr: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "24px 0 16px 0",
};

const footer: React.CSSProperties = {
  fontSize: "11px",
  color: "#9ca3af",
  textAlign: "center" as const,
  margin: 0,
};
