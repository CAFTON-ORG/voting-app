"use client";

import { cn } from "@/lib/utils";

/** A text field that looks like the text it edits, and saves when the person leaves it or presses Enter. */
export function InlineText({
  value,
  onSave,
  label,
  className,
  placeholder,
  maxLength = 160,
  allowEmpty = false,
}: {
  value: string;
  onSave: (next: string) => void;
  label: string;
  className?: string;
  placeholder?: string;
  maxLength?: number;
  /** Whether clearing the field saves it empty. Otherwise the old text comes back. */
  allowEmpty?: boolean;
}) {
  return (
    <input
      // Remounts when the saved value changes, so the field never shows something stale.
      key={value}
      defaultValue={value}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (!next && !allowEmpty) event.target.value = value;
        else if (next !== value) onSave(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          event.currentTarget.value = value;
          event.currentTarget.blur();
        }
      }}
      className={cn(
        "hover:bg-muted/60 focus-visible:bg-background focus-visible:ring-ring w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 text-ellipsis outline-none focus-visible:border-transparent focus-visible:ring-2",
        className,
      )}
    />
  );
}
