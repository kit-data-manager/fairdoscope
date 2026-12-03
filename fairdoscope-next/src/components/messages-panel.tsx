"use client";

import { CircleAlert, Info, X } from "lucide-react";
import type { Messages } from "@/hooks/use-explorer";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

export function MessagesPanel({ log }: { log: Messages }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Button onClick={() => log.clear()}>Remove all</Button>
        <Button onClick={() => log.clear("info")}>Remove information</Button>
        <Button variant="danger" onClick={() => log.clear("error")}>
          Remove errors
        </Button>
      </div>
      <ul className="max-h-80 space-y-2 overflow-y-auto" aria-live="polite">
        {log.messages.length === 0 && <li className="text-sm text-muted">No messages.</li>}
        {log.messages.map((m) => {
          const Icon = m.level === "error" ? CircleAlert : Info;
          return (
            <li
              key={m.id}
              className={cn(
                "flex items-start gap-3 rounded-lg border px-3 py-2 text-sm",
                m.level === "error" ? "border-danger/40 bg-danger/10" : "border-success/30 bg-success/10",
              )}
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", m.level === "error" ? "text-danger" : "text-success")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="break-words">{m.text}</p>
                <time className="text-xs text-muted">{m.time.toLocaleTimeString()}</time>
              </div>
              <button
                type="button"
                onClick={() => log.close(m.id)}
                aria-label="Close message"
                className="cursor-pointer rounded p-1 text-muted hover:bg-surface-muted"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
