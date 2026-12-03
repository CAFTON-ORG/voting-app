"use client";

import { useActionState } from "react";

import { TextField } from "@/components/shared/text-field";
import { TimeZoneField } from "@/components/shared/time-zone-field";
import { useFormChecks } from "@/hooks/use-form-checks";
import { checks } from "@/lib/form-checks";
import { Button } from "@/components/ui/button";

import { updateOrganizationSettingsAction, type SettingsFormState } from "../actions/settings";
import { FormFeedback } from "@/components/shared/form-feedback";

const initial: SettingsFormState = {};

export function SettingsForm({ name, timeZone, zones }: { name: string; timeZone: string; zones: readonly string[] }) {
  const [state, action, pending] = useActionState(updateOrganizationSettingsAction, initial);
  const form = useFormChecks({ name: [checks.length(2, 80, "Enter the name of your organization.")] });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-5">
      <TextField
        label="Organization name"
        name="name"
        required
        maxLength={80}
        defaultValue={name}
        {...form.field("name")}
      />
      <TimeZoneField key={timeZone} zones={zones} defaultValue={timeZone} />

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}
