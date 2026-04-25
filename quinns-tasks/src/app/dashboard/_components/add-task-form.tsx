"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { createTaskFromText } from "../actions";

export function AddTaskForm() {
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!text.trim()) return;
    const fd = new FormData();
    fd.set("text", text.trim());
    startTransition(async () => {
      try {
        await createTaskFromText(fd);
        setText("");
        toast.success("Task added");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't add task");
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <Textarea
        placeholder='e.g. "ultra important: file MSJ in Smith v Jones by Friday 2pm"'
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || !text.trim()}>
          {pending ? "Parsing..." : "Add task"}
        </Button>
      </div>
    </form>
  );
}
