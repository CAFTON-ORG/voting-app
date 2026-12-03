"use client";

import { useId } from "react";

import { Field } from "@/components/shared/field";
import { useDismissibleError } from "@/components/shared/use-dismissible-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string; hint?: string; disabled?: boolean };

/**
 * The standard dropdown (the shadcn Select) for a value picked from a list. With `name` it submits
 * with a plain form like any input. `onValueChange` makes it controlled by the caller.
 * A saved value that is no longer in `options` stays shown so opening an old record never changes it.
 */
export function SelectInput({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = "Choose…",
  required,
  disabled,
  invalid,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <Select
      name={name}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onValueChange?.(next === null || next === undefined ? "" : String(next))}
      required={required}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} aria-invalid={invalid} className={cn("w-full", className)}>
        <SelectValue placeholder={placeholder}>
          {(current: string | null) =>
            options.find((option) => option.value === current)?.label ?? (current || placeholder)
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
            {option.hint && <span className="text-muted-foreground ml-auto pl-3 text-xs">{option.hint}</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A labelled dropdown with its hint and error wired together. */
export function SelectField({
  label,
  error,
  hint,
  className,
  clearOnEdit = true,
  ...select
}: { label: string; error?: string; hint?: string; className?: string; clearOnEdit?: boolean } & Omit<
  Parameters<typeof SelectInput>[0],
  "aria-label" | "invalid"
>) {
  const generated = useId();
  const id = select.id ?? generated;
  const dismiss = useDismissibleError(error, clearOnEdit);
  return (
    <div className={className} {...dismiss.rootProps}>
      <Field id={id} label={label} error={dismiss.shown} hint={hint} required={select.required}>
        <SelectInput {...select} id={id} invalid={Boolean(dismiss.shown)} />
      </Field>
    </div>
  );
}
