"use client";

import { useActionState, useState } from "react";

import { FormFeedback } from "@/components/shared/form-feedback";
import { DateTimeField } from "@/components/shared/date-time-field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import { saveNominationSettingsAction, type NominationState } from "../actions/nominations";

const initial: NominationState = {};

/** On or off, and until when. */
export function NominationSettings({
  eventId,
  open,
  closesAt,
  timeZone,
}: {
  eventId: string;
  open: boolean;
  /** A wall-clock time "YYYY-MM-DDTHH:mm", already in the organization's time zone. */
  closesAt: string;
  timeZone: string;
}) {
  const [state, action, pending] = useActionState(saveNominationSettingsAction.bind(null, eventId), initial);
  const [on, setOn] = useState(open);
  const [until, setUntil] = useState(closesAt);
  return (
    <form action={action} className="grid gap-4">
      <FormFeedback state={state} />
      <label className="flex items-center justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium">Accept nominations</span>
          <span className="text-muted-foreground">Anyone who may vote can put a name forward.</span>
        </span>
        <Switch name="open" checked={on} onCheckedChange={setOn} />
      </label>
      {on && (
        <DateTimeField
          label="Closes"
          name="closesAt"
          value={until}
          onChange={setUntil}
          clearable
          notPast
          hint={`Optional. Times are in ${timeZone}.`}
          error={state.fieldErrors?.closesAt}
        />
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
