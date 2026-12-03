"use client";

import { useActionState, useState } from "react";
import { Copy, UsersRound } from "lucide-react";

import { ChipsField } from "@/components/shared/chips-field";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { DateTimeField } from "@/components/shared/date-time-field";
import { FormFeedback } from "@/components/shared/form-feedback";
import { SelectField } from "@/components/shared/select-field";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import {
  deleteEventAction,
  duplicateEventAction,
  scheduleAction,
  setArchivedAction,
  updateDetailsAction,
  updateEligibilityAction,
} from "../actions/events";
import type { EventActionState } from "../services/outcome";
import { ACCESS_INFO, RESULTS_INFO } from "../rules/methods";
import { ACCESS_MODES, RESULTS_VISIBILITY, type AccessMode, type ResultsVisibility } from "../types/core";

const initial: EventActionState = {};

export function ScheduleForm({
  eventId,
  opensAt,
  closesAt,
  live,
  timeZone,
}: {
  eventId: string;
  /** Wall-clock times "YYYY-MM-DDTHH:mm", already in the organization's time zone. */
  opensAt: string;
  closesAt: string;
  /** Voting is open or paused: only the closing time moves, and a reason is needed. */
  live: boolean;
  timeZone: string;
}) {
  const [state, action, pending] = useActionState(scheduleAction.bind(null, eventId), initial);
  return (
    <form action={action} className="grid gap-4">
      <FormFeedback state={state} />
      {!live && <DateTimeField label="Voting opens" name="opensAt" defaultValue={opensAt} notPast required />}
      <DateTimeField
        label="Voting closes"
        name="closesAt"
        defaultValue={closesAt}
        notPast
        required
        hint={`Times are in ${timeZone}.`}
      />
      {live && closesAt && (
        <TextField label="Why is the closing time changing?" name="reason" required maxLength={300} />
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : !live ? "Save schedule" : closesAt ? "Change closing time" : "Set closing time"}
      </Button>
    </form>
  );
}

export function DetailsForm({
  eventId,
  event,
  nameLocked,
}: {
  eventId: string;
  event: {
    name: string;
    summary: string;
    description: string;
    resultsVisibility: ResultsVisibility;
    showTurnout: boolean;
  };
  nameLocked: boolean;
}) {
  const [state, action, pending] = useActionState(updateDetailsAction.bind(null, eventId), initial);
  const [results, setResults] = useState<string>(event.resultsVisibility);
  const [turnout, setTurnout] = useState(event.showTurnout);
  return (
    <form action={action} className="grid gap-4">
      <FormFeedback state={state} />
      {/* A disabled input is not submitted, so a locked name travels in a hidden field. */}
      {nameLocked && <input type="hidden" name="name" value={event.name} />}
      <TextField
        label="Event name"
        name={nameLocked ? undefined : "name"}
        defaultValue={event.name}
        disabled={nameLocked}
        hint={nameLocked ? "Locked once voting has opened." : undefined}
        maxLength={120}
        error={state.fieldErrors?.name}
      />
      <TextField
        label="One-line summary"
        name="summary"
        defaultValue={event.summary}
        maxLength={200}
        error={state.fieldErrors?.summary}
      />
      <TextAreaField
        label="About this vote"
        name="description"
        defaultValue={event.description}
        rows={5}
        maxLength={4000}
        hint="Rules, how winners are chosen, who to contact."
        error={state.fieldErrors?.description}
      />
      <SelectField
        label="Who can see the results"
        name="resultsVisibility"
        value={results}
        onValueChange={setResults}
        options={RESULTS_VISIBILITY.map((value) => ({ value, label: RESULTS_INFO[value].label }))}
        hint={RESULTS_INFO[results as ResultsVisibility]?.hint}
      />
      <label className="flex items-center justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium">Show turnout publicly</span>
          <span className="text-muted-foreground">The number of ballots cast, never the count per choice.</span>
        </span>
        <Switch name="showTurnout" checked={turnout} onCheckedChange={setTurnout} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}

export function EligibilityForm({
  eventId,
  access,
  allowedDomains,
  quorum,
  locked,
}: {
  eventId: string;
  access: AccessMode;
  allowedDomains: string[];
  quorum: number | null;
  locked: boolean;
}) {
  const [state, action, pending] = useActionState(updateEligibilityAction.bind(null, eventId), initial);
  const [mode, setMode] = useState<string>(access);
  return (
    <form action={action} className="grid gap-4">
      <FormFeedback state={state} />
      <SelectField
        label="Who may vote"
        name="access"
        value={mode}
        onValueChange={setMode}
        disabled={locked}
        options={ACCESS_MODES.map((value) => ({ value, label: ACCESS_INFO[value].label }))}
        hint={ACCESS_INFO[mode as AccessMode]?.hint}
      />
      {mode === "domain" && (
        <ChipsField
          label="Email domains"
          name="allowedDomains"
          defaultValue={allowedDomains}
          prefix="@"
          placeholder="school.edu"
          hint="Type a domain and press Enter. Anyone signed in with an address there may vote."
          disabled={locked}
          error={state.fieldErrors?.allowedDomains}
          normalize={(value) => value.trim().toLowerCase().replace(/^@/, "")}
          validate={(value) =>
            /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) ? null : "that is not a domain, such as school.edu"
          }
        />
      )}
      <TextField
        label="Quorum (ballots needed)"
        name="quorum"
        type="number"
        inputMode="numeric"
        min={1}
        max={1000000}
        defaultValue={quorum ?? ""}
        disabled={locked}
        placeholder="None"
        hint="Below this number, no motion with a pass threshold can carry."
        error={state.fieldErrors?.quorum}
      />
      {locked ? (
        <p className="text-muted-foreground text-sm">These are locked once voting has opened.</p>
      ) : (
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      )}
    </form>
  );
}

/** Starts the next one from this one: the same ballot and rules, as a new draft. */
export function CopyEvent({ eventId, withVoters }: { eventId: string; withVoters: boolean }) {
  const note =
    "A new draft gets the same questions, choices, rules and voting page. Times, ballots, results, photos and access codes are not copied.";
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmButton
        variant="outline"
        destructive={false}
        title="Copy this event?"
        description={note}
        confirmLabel="Make a copy"
        run={() => duplicateEventAction(eventId, false)}
      >
        <Copy aria-hidden="true" /> Make a copy
      </ConfirmButton>
      {withVoters && (
        <ConfirmButton
          variant="outline"
          destructive={false}
          title="Copy this event and its voter list?"
          description={`${note} The voter list comes with it.`}
          confirmLabel="Copy with voters"
          run={() => duplicateEventAction(eventId, true)}
        >
          <UsersRound aria-hidden="true" /> Copy with voter list
        </ConfirmButton>
      )}
    </div>
  );
}

export function EventDanger({
  eventId,
  archived,
  canArchive,
  canDelete,
}: {
  eventId: string;
  archived: boolean;
  canArchive: boolean;
  canDelete: boolean;
}) {
  if (!canArchive && !canDelete)
    return (
      <p className="text-muted-foreground text-sm">
        An event with votes is kept for the record. It can be archived after voting ends.
      </p>
    );
  return (
    <div className="flex flex-wrap gap-2">
      {canArchive && (
        <ConfirmButton
          variant="outline"
          destructive={false}
          title={archived ? "Restore this event?" : "Archive this event?"}
          description={
            archived
              ? "It returns to your list of current events."
              : "It leaves your current list and your public website. Its results and records are kept."
          }
          confirmLabel={archived ? "Restore" : "Archive"}
          run={() => setArchivedAction(eventId, !archived)}
        >
          {archived ? "Restore event" : "Archive event"}
        </ConfirmButton>
      )}
      {canDelete && (
        <ConfirmButton
          variant="destructive"
          title="Delete this event?"
          description="The event and its ballot are removed. This cannot be undone."
          confirmLabel="Delete event"
          run={() => deleteEventAction(eventId)}
        >
          Delete event
        </ConfirmButton>
      )}
    </div>
  );
}
