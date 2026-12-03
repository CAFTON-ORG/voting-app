"use client";

import { cn } from "@/lib/utils";

/**
 * A short row of one-tap choices (1 Week · 2 Weeks · 1 Month): a radio group drawn as chips, for
 * choosing one of a few presets without opening a dropdown. Use a Select when there are more than six.
 */
export function OptionChips<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={cn(
              "focus-visible:ring-ring rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
              checked ? "border-primary bg-primary/5 text-primary font-medium" : "text-foreground hover:bg-muted/60",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
