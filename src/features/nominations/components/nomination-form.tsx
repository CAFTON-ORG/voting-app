"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";

import { notify } from "@/components/shared/form-feedback";
import { SelectField } from "@/components/shared/select-field";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";

import { fileNominationAction, type NominationState } from "../actions/nominations";
import { NOMINATION_LIMITS } from "../rules/nomination";

/** One name for one question. What was typed stays if something is wrong, and clears once it is sent. */
export function NominationForm({ slug, questions }: { slug: string; questions: { id: string; title: string }[] }) {
  const [question, setQuestion] = useState(questions[0]?.id ?? "");
  const [state, setState] = useState<NominationState>({});
  const [pending, startTransition] = useTransition();
  const errors = state.fieldErrors ?? {};
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        // Submitted by hand: a form action would empty the fields even when the answer is "check this".
        event.preventDefault();
        const form = event.currentTarget;
        startTransition(async () => {
          const result = await fileNominationAction(slug, {}, new FormData(form));
          setState(result);
          notify(result);
          if (result.saved) form.reset();
        });
      }}
    >
      <SelectField
        label="Position or category"
        name="contestId"
        value={question}
        onValueChange={setQuestion}
        options={questions.map((q) => ({ value: q.id, label: q.title }))}
        error={errors.contestId}
      />
      <TextField label="Name" name="name" required maxLength={NOMINATION_LIMITS.name} error={errors.name} />
      <TextField
        label="Course, role or department"
        name="subtitle"
        maxLength={NOMINATION_LIMITS.subtitle}
        hint="Optional. Shown under the name."
        error={errors.subtitle}
      />
      <TextAreaField
        label="Why they should stand"
        name="statement"
        rows={4}
        maxLength={NOMINATION_LIMITS.statement}
        hint="Optional. If accepted, voters can read this."
        error={errors.statement}
      />
      <div className="grid gap-1.5">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="agreed"
            className="accent-primary mt-0.5 size-5 shrink-0"
            aria-describedby={errors.agreed ? "agreed-error" : undefined}
            aria-invalid={errors.agreed ? true : undefined}
          />
          <span className="font-medium">This person agrees to stand, or it is me.</span>
        </label>
        {errors.agreed && (
          <p id="agreed-error" role="alert" className="text-destructive text-sm">
            {errors.agreed}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        <Send aria-hidden="true" /> {pending ? "Sending…" : "Send nomination"}
      </Button>
    </form>
  );
}
