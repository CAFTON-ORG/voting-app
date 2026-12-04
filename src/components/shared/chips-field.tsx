"use client";

import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { X } from "lucide-react";

import { Field } from "@/components/shared/field";
import { cn } from "@/lib/utils";

/**
 * A list of short values typed as chips, such as email domains. Enter, comma, space or Tab adds what is typed; a pasted
 * list becomes several chips; Backspace in an empty box removes the last one; each chip has its own remove button.
 * `normalize` tidies a value (for a domain: lower case, no leading @) and `validate` says what is wrong with one, which
 * is shown and keeps it out. The form receives the chips joined by commas in a hidden input named `name`, so the server
 * reads it like the plain text field it replaces.
 */
export function ChipsField({
  label,
  name,
  defaultValue = [],
  placeholder,
  hint,
  error,
  disabled,
  max = 20,
  prefix,
  normalize = (value) => value.trim(),
  validate,
}: {
  label: string;
  name: string;
  defaultValue?: string[];
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  /** The most chips allowed. */
  max?: number;
  /** Shown before each chip's text, such as "@". */
  prefix?: string;
  normalize?: (value: string) => string;
  validate?: (value: string) => string | null;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [chips, setChips] = useState<string[]>(defaultValue);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const add = (raw: string) => {
    const values = raw
      .split(/[\s,;]+/)
      .map(normalize)
      .filter(Boolean);
    if (values.length === 0) return true;
    let next = [...chips];
    for (const value of values) {
      const wrong = validate?.(value);
      if (wrong) {
        setProblem(`${value}: ${wrong}`);
        return false;
      }
      if (next.includes(value)) continue;
      if (next.length >= max) {
        setProblem(`Use at most ${max}.`);
        return false;
      }
      next = [...next, value];
    }
    setChips(next);
    setProblem(null);
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (["Enter", ",", " ", ";"].includes(event.key) || (event.key === "Tab" && draft.trim())) {
      if (!draft.trim() && event.key !== "Enter") return;
      event.preventDefault();
      if (add(draft)) setDraft("");
    } else if (event.key === "Backspace" && draft === "" && chips.length > 0) {
      setChips(chips.slice(0, -1));
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (!/[\s,;]/.test(text)) return;
    event.preventDefault();
    if (add(text)) setDraft("");
  };

  const shown = problem ?? error;
  return (
    <Field id={id} label={label} error={shown} hint={disabled ? undefined : hint}>
      <div
        className={cn(
          "border-input bg-background focus-within:ring-ring/50 focus-within:border-ring flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors focus-within:ring-3",
          shown && "border-destructive",
          disabled && "cursor-not-allowed opacity-60",
        )}
        onClick={() => input.current?.focus()}
      >
        <input type="hidden" name={name} value={chips.join(", ")} />
        {chips.map((chip) => (
          <span
            key={chip}
            className="bg-muted text-foreground inline-flex h-7 items-center gap-1 rounded-full pr-1 pl-2.5 text-sm font-medium"
          >
            {prefix && <span className="text-muted-foreground">{prefix}</span>}
            {chip}
            {!disabled && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setChips(chips.filter((c) => c !== chip));
                }}
                className="text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:ring-ring flex size-5 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
                aria-label={`Remove ${prefix ?? ""}${chip}`}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        <input
          ref={input}
          id={id}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value);
            if (problem) setProblem(null);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          // Typing then leaving the box keeps what was typed, as a chip.
          onBlur={() => draft.trim() && add(draft) && setDraft("")}
          placeholder={disabled ? "" : chips.length === 0 ? placeholder : "Add another"}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className="placeholder:text-muted-foreground h-7 min-w-32 flex-1 bg-transparent px-1 text-sm outline-none disabled:cursor-not-allowed"
        />
      </div>
    </Field>
  );
}
