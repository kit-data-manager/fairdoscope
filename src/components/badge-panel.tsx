"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { badgeSnippet, badgeUrl, placeholderBadgeUrl, pidComponentSnippet, type BadgeFormat } from "@/lib/badge";
import { PidPreview } from "./pid-preview";
import { Button } from "./ui";
import type { Messages } from "@/hooks/use-explorer";

async function copy(text: string, ok: string, log: Messages) {
  try {
    await navigator.clipboard.writeText(text);
    log.info(ok);
    return true;
  } catch {
    log.error("Failed to copy to clipboard.");
    return false;
  }
}

function CopyButton({ label, onCopy }: { label: string; onCopy: () => Promise<boolean> }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      onClick={async () => {
        if (await onCopy()) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {label}
    </Button>
  );
}

export function BadgePanel({ pid, log }: { pid: string | null; log: Messages }) {
  const copyBadge = (format: BadgeFormat) => () =>
    copy(badgeSnippet(pid!, window.location.href, format), "Badge copied to clipboard.", log);

  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pid ? badgeUrl(pid) : placeholderBadgeUrl()} alt={pid ? `FAIR DO badge for ${pid}` : "No FDO selected"} className="max-w-full" />
      {pid && (
        <div className="flex flex-wrap gap-2">
          <CopyButton label="Copy HTML" onCopy={copyBadge("html")} />
          <CopyButton label="Copy Markdown" onCopy={copyBadge("markdown")} />
        </div>
      )}
    </div>
  );
}

export function PidComponentPanel({ pid, log }: { pid: string | null; log: Messages }) {
  if (!pid) return <p className="text-sm text-muted">Load an FDO to see its pid-component preview.</p>;
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <PidPreview key={pid} value={pid} />
      </div>
      <CopyButton label="Copy code" onCopy={() => copy(pidComponentSnippet(pid), "Code copied to clipboard.", log)} />
    </div>
  );
}
