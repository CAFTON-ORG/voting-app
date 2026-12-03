import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Progress through a multi-step flow. Done steps show a tick, the current one is filled, and the
 * label always says where you are (color is never the only signal). Where the steps are narrow (a phone, or the phone
 * preview in the editor) only the current label shows; that is decided by the width of the stepper itself, not of the screen. `onSelect` lets people jump back to a step they already finished.
 */
export function Stepper({
  steps,
  current,
  onSelect,
  className,
}: {
  steps: { id: string; label: string }[];
  current: number;
  onSelect?: (index: number) => void;
  className?: string;
}) {
  return (
    <nav aria-label="Progress" className={cn("@container", className)}>
      <ol className="flex items-center gap-2">
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          const last = index === steps.length - 1;
          // Where only one label fits, it is the current step's, or the last one's when everything is done.
          const named = active || (last && current >= steps.length);
          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors",
                  done && "bg-primary text-primary-foreground border-primary",
                  active && "border-primary text-primary ring-primary/20 ring-3",
                  !done && !active && "text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span
                className={cn(
                  "truncate text-sm",
                  active ? "font-medium" : "text-muted-foreground",
                  !named && "hidden @md:inline",
                )}
              >
                {step.label}
              </span>
            </>
          );
          return (
            <li
              key={step.id}
              aria-current={active ? "step" : undefined}
              className={cn("flex min-w-0 items-center gap-2", last ? "shrink-0" : "flex-auto")}
            >
              {done && onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  className="focus-visible:ring-ring flex min-w-0 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:outline-none"
                >
                  {body}
                  <span className="sr-only">(completed, go back)</span>
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-2">{body}</span>
              )}
              {index < steps.length - 1 && (
                <span aria-hidden="true" className={cn("h-px flex-1", done ? "bg-primary" : "bg-border")} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
