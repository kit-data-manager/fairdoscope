"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-foreground hover:opacity-90",
  secondary: "border border-border bg-surface hover:bg-surface-muted",
  ghost: "hover:bg-surface-muted",
  danger: "border border-danger/40 text-danger hover:bg-danger/10",
};

export function Button({
  variant = "secondary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Card({
  title,
  icon,
  actions,
  children,
  className,
  collapsible = false,
  defaultOpen = true,
  badge,
}: {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Header becomes a toggle; the content is only rendered while open. */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Small label next to the title, e.g. a message count. */
  badge?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  const expanded = !collapsible || open;
  const heading = (
    <>
      {icon}
      {title}
      {badge}
    </>
  );

  return (
    <section className={cn("rounded-xl border border-border bg-surface shadow-sm", className)}>
      <header
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 px-4 py-3",
          expanded && "border-b border-border",
        )}
      >
        <h2 className="text-sm font-semibold">
          {collapsible ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={contentId}
              onClick={() => setOpen((v) => !v)}
              className="-mx-2 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-surface-muted"
            >
              {heading}
              <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} aria-hidden />
            </button>
          ) : (
            <span className="flex items-center gap-2">{heading}</span>
          )}
        </h2>
        {expanded && actions}
      </header>
      {expanded && (
        <div id={contentId} className="p-4">
          {children}
        </div>
      )}
    </section>
  );
}