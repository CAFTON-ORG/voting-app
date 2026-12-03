"use client";

import { Check } from "lucide-react";

import { THEMES } from "@/config/themes";

/** The public pages' color, as a row of swatches. A radio group, so it works by keyboard and submits with its form. */
export function ThemePicker({
  value,
  onChange,
  name = "theme",
}: {
  value: string;
  onChange: (value: string) => void;
  /** The form field it submits as. */
  name?: string;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">Color</legend>
      <div className="grid max-w-[20rem] grid-cols-7 gap-1.5">
        {THEMES.map((theme) => (
          <label
            key={theme.id}
            title={theme.label}
            className="has-focus-visible:ring-ring flex aspect-square w-full max-w-10 cursor-pointer items-center justify-center rounded-full border text-white has-focus-visible:ring-2"
            style={{ backgroundColor: theme.primary }}
          >
            <input
              type="radio"
              name={name}
              value={theme.id}
              checked={value === theme.id}
              onChange={() => onChange(theme.id)}
              className="sr-only"
            />
            <span className="sr-only">{theme.label}</span>
            {value === theme.id && <Check className="size-5" aria-hidden="true" />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
