"use client";

import { useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { generateLinkCode } from "../actions";

export function LinkCodeButton() {
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function generate() {
    startTransition(async () => {
      try {
        const { code, expires_at } = await generateLinkCode();
        setCode(code);
        setExpiresAt(expires_at);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't generate code");
      }
    });
  }

  function copy() {
    if (!code) return;
    navigator.clipboard.writeText(code);
    toast.success("Copied");
  }

  return (
    <div className="space-y-3">
      <Button onClick={generate} disabled={pending}>
        {pending ? "Generating..." : "Generate Telegram link code"}
      </Button>
      {code && (
        <div className="rounded-md border bg-muted/50 p-4">
          <div className="flex items-center justify-between gap-3">
            <code className="select-all text-2xl font-bold tracking-widest">{code}</code>
            <Button size="sm" variant="outline" onClick={copy}>
              <Copy className="mr-1 h-3 w-3" /> Copy
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            In Telegram, message your bot:{" "}
            <code className="rounded bg-background px-1 py-0.5">/link {code}</code>
          </p>
          {expiresAt && (
            <p className="mt-1 text-xs text-muted-foreground">
              Expires {new Date(expiresAt).toLocaleTimeString()} (10 min).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
