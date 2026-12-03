import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * What to show instead of an empty list: say what is missing and offer the next step. The icon sits in a soft tile of
 * the organization's color with a faint ring around it, so an empty page still looks finished and invites the next move.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Smaller, for the inside of a card or a side panel. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        compact
          ? "flex flex-col items-center justify-center gap-2 px-4 py-6 text-center"
          : "flex flex-col items-center justify-center gap-4 px-6 py-16 text-center",
        className,
      )}
    >
      {Icon && (
        <div
          className={cn(
            "bg-primary/10 text-primary ring-primary/10 flex items-center justify-center rounded-2xl ring-8",
            compact ? "size-9 rounded-xl ring-3" : "size-14",
          )}
        >
          <Icon className={compact ? "size-4" : "size-6"} aria-hidden="true" />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <h3 className={cn("font-semibold tracking-tight", compact ? "text-sm" : "text-lg")}>{title}</h3>
        {description && (
          <p className={cn("text-muted-foreground max-w-sm text-sm text-pretty", compact && "text-xs")}>
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
