"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";

import { FormFeedback } from "@/components/shared/form-feedback";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { useFormChecks } from "@/hooks/use-form-checks";
import { checks } from "@/lib/form-checks";
import { cn } from "@/lib/utils";

import { createEventAction } from "../actions/events";
import type { EventActionState } from "../services/outcome";
import { METHOD_INFO } from "../rules/methods";
import { TemplateThumb } from "./template-thumb";
import { TEMPLATES } from "../rules/templates";

const initial: EventActionState = {};

/** Pick a starting point, name the event, and go straight to its ballot. */
export function CreateEventForm({ start }: { start?: string }) {
  const [state, action, pending] = useActionState(createEventAction, initial);
  const [template, setTemplate] = useState<string>(TEMPLATES.find((t) => t.id === start)?.id ?? TEMPLATES[0].id);
  const form = useFormChecks({ name: [checks.length(2, 120, "Enter a name.")] });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-8">
      <FormFeedback state={state} />
      <fieldset className="grid gap-3">
        <legend className="mb-3 text-lg font-semibold">What kind of vote is it?</legend>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {TEMPLATES.map((item) => {
            const methods = [...new Set(item.contests.map((c) => METHOD_INFO[c.method].label))];
            return (
              <label
                key={item.id}
                className={cn(
                  "group has-focus-visible:ring-ring bg-card relative flex cursor-pointer flex-col overflow-hidden rounded-xl transition-shadow has-focus-visible:ring-2",
                  template === item.id
                    ? "shadow-[0_0_0_1.5px_var(--foreground),0_8px_24px_-12px_oklch(0_0_0/0.25)]"
                    : "shadow-card hover:shadow-[0_0_0_1px_var(--border),0_8px_24px_-12px_oklch(0_0_0/0.18)]",
                )}
              >
                <input
                  type="radio"
                  name="template"
                  value={item.id}
                  checked={template === item.id}
                  onChange={() => setTemplate(item.id)}
                  className="sr-only"
                />
                {/* On a phone the pictures would make nine kinds a long scroll, so there the names do the work. */}
                <TemplateThumb template={item} className="max-sm:hidden" />
                {/* The mark of a chosen row on a ballot: the label carries it, not the color alone. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-3 right-3 flex size-6 items-center justify-center rounded-full border transition-colors max-sm:top-4",
                    template === item.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card group-hover:border-foreground/30",
                  )}
                >
                  {template === item.id && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="grid content-start gap-1 p-4 pr-12 sm:pr-4">
                  <span className="font-semibold tracking-tight">{item.label}</span>
                  {/* On a phone only the chosen one is explained, so nine kinds fit without a long scroll. */}
                  <span className={cn("text-muted-foreground text-sm", template !== item.id && "max-sm:sr-only")}>
                    {item.description}
                  </span>
                  {methods.length > 0 && (
                    <span className={cn("text-muted-foreground text-xs", template !== item.id && "max-sm:sr-only")}>
                      {methods.join(" · ")}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {/* On a phone the name and the button stay in reach while the kinds scroll above them. */}
      <div className="max-sm:bg-background grid max-w-xl gap-4 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:-mb-4 max-sm:gap-3 max-sm:border-t max-sm:p-4">
        <TextField
          label="Event name"
          name="name"
          placeholder="Student Council Election 2027"
          required
          maxLength={120}
          {...form.field("name")}
        />
        <Button type="submit" disabled={pending} className="justify-self-start max-sm:justify-self-stretch">
          {pending ? "Creating…" : "Create event"}
        </Button>
      </div>
    </form>
  );
}
