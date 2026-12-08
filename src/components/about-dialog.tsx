"use client";

import { ExternalLink, Info, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import logo from "@/assets/logo.png";
import { Button } from "./ui";

const APP_NAME = "FAIR-DOscope";
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "development";
const APP_DESCRIPTION = "Explore the facets of FAIR Digital Objects: resolve PIDs, inspect records and navigate through connected FAIR DOs.";
const GITHUB_URL = "https://github.com/kit-data-manager/fairdoscope";
const PRIVACY_URL = "https://www.kit.edu/privacypolicy.php";
const LEGALS_URL = "https://www.kit.edu/legals.php";

function ExternalLinkButton({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
    >
      {children}
      <ExternalLink className="size-4 text-muted" aria-hidden />
    </a>
  );
}

export function AboutDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <Button variant="ghost" aria-label="About" title="About" onClick={() => setOpen(true)} className="gap-1.5">
        <Info className="size-5" aria-hidden />
        About
      </Button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-title"
          className="fixed inset-0 z-50 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="absolute inset-0 bg-black/50" aria-hidden />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-surface p-6 text-center shadow-lg">
            <div className="flex justify-end">
              <Button variant="ghost" aria-label="Close" title="Close" onClick={() => setOpen(false)} className="size-9 px-0">
                <X className="size-5" aria-hidden />
              </Button>
            </div>

            <Image src={logo} alt="" width={64} height={64} className="mx-auto rounded-full" />

            <h2 id="about-title" className="mt-3 text-lg font-bold">
              {APP_NAME}
            </h2>
            <p className="mt-2 text-sm text-muted">{APP_DESCRIPTION}</p>
            <p className="mt-2 text-xs text-muted">Version {APP_VERSION}</p>
            <p className="mt-2 text-xs text-muted">© 2026 Karlsruhe Institute of Technology (KIT)</p>

            <div className="mt-4 flex gap-2">
              <ExternalLinkButton href={GITHUB_URL}>GitHub</ExternalLinkButton>
              <ExternalLinkButton href={PRIVACY_URL}>Privacy</ExternalLinkButton>
              <ExternalLinkButton href={LEGALS_URL}>Legal</ExternalLinkButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
