"use client";

import { useDismissibleError } from "@/components/shared/use-dismissible-error";
import { useId, type ComponentProps } from "react";

import { Field } from "@/components/shared/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** A labelled text input with its hint and error wired together. The standard text control for every form. */
export function TextField({
  label,
  error,
  hint,
  className,
  clearOnEdit = true,
  ...input
}: { label: string; error?: string; hint?: string; className?: string; clearOnEdit?: boolean } & Omit<
  ComponentProps<typeof Input>,
  "id"
> & {
    id?: string;
  }) {
  const generated = useId();
  const id = input.id ?? generated;
  const dismiss = useDismissibleError(error, clearOnEdit);
  const shown = dismiss.shown;
  return (
    <div className={className} {...dismiss.rootProps}>
      <Field id={id} label={label} error={shown} hint={hint} required={input.required}>
        <Input
          {...input}
          id={id}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `${id}-error` : hint ? `${id}-hint` : undefined}
        />
      </Field>
    </div>
  );
}

/** A labelled multi-line text box. */
export function TextAreaField({
  label,
  error,
  hint,
  className,
  clearOnEdit = true,
  ...input
}: { label: string; error?: string; hint?: string; className?: string; clearOnEdit?: boolean } & Omit<
  ComponentProps<typeof Textarea>,
  "id"
> & {
    id?: string;
  }) {
  const generated = useId();
  const id = input.id ?? generated;
  const dismiss = useDismissibleError(error, clearOnEdit);
  const shown = dismiss.shown;
  return (
    <div className={className} {...dismiss.rootProps}>
      <Field id={id} label={label} error={shown} hint={hint} required={input.required}>
        <Textarea
          {...input}
          id={id}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `${id}-error` : hint ? `${id}-hint` : undefined}
        />
      </Field>
    </div>
  );
}
