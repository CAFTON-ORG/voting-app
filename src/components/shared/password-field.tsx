"use client";

import { useDismissibleError } from "@/components/shared/use-dismissible-error";
import { useId, useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Field } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** A labelled password input with a show/hide button, so people can check what they typed on a phone. */
export function PasswordField({
  label,
  error,
  hint,
  className,
  clearOnEdit = true,
  ...input
}: { label: string; error?: string; hint?: string; className?: string; clearOnEdit?: boolean } & Omit<
  ComponentProps<typeof Input>,
  "id" | "type"
> & {
    id?: string;
  }) {
  const generated = useId();
  const id = input.id ?? generated;
  const [visible, setVisible] = useState(false);
  const dismiss = useDismissibleError(error, clearOnEdit);
  const shown = dismiss.shown;

  return (
    <div className={className} {...dismiss.rootProps}>
      <Field id={id} label={label} error={shown} hint={hint} required={input.required}>
        <div className="relative">
          <Input
            {...input}
            id={id}
            type={visible ? "text" : "password"}
            className="pr-10"
            aria-invalid={shown ? true : undefined}
            aria-describedby={shown ? `${id}-error` : hint ? `${id}-hint` : undefined}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-0.5 -translate-y-1/2"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </Field>
    </div>
  );
}
