"use client";

import { useId, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A card whose body opens and closes: the disclosure pattern (a button with `aria-expanded` that controls the
 * panel). The header always shows what is inside in one line, so closed cards still tell you their state. The
 * caller owns `open`, which lets a group of them behave as an accordion (one open at a time) or stand alone.
 */
export function CollapsibleCard({
  icon,
  title,
  summary,
  open,
  onToggle,
  invalid = false,
  handle,
  children,
  className,
}: {
  icon?: ReactNode;
  title: string;
  /** One line under the title, e.g. "Mobile optional · Email optional". */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  /** Marks a card that holds a problem, so it is not missed while closed. */
  invalid?: boolean;
  /** A drag handle, drawn inside the card at the start of its header. */
  handle?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const panelId = useId();
  return (
    <section className={cn("bg-card rounded-lg border", invalid && "border-destructive", className)}>
      <h3 className="flex items-center">
        {handle && <span className="pl-2">{handle}</span>}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:outline-none"
        >
          {icon && (
            <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
              {icon}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{title}</span>
            {summary && <span className="text-muted-foreground block truncate text-xs">{summary}</span>}
          </span>
          <ChevronDown
            className={cn("text-muted-foreground size-4 shrink-0 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open && (
        <div id={panelId} className="grid gap-4 border-t p-4">
          {children}
        </div>
      )}
    </section>
  );
}
