"use client";

import { useState, useTransition } from "react";
import { Lock, Pause, Play, RotateCcw, Square, Undo2 } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { notify } from "@/components/shared/form-feedback";
import { DateTimeField } from "@/components/shared/date-time-field";
import { TextAreaField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { runCommandAction } from "../actions/events";
import type { OpeningNote } from "../rules/readiness";
import type { EventCommand } from "../rules/state";
import { OpeningNotes } from "./opening-notes";

function ReopenButton({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const [closesAt, setClosesAt] = useState("");
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <RotateCcw aria-hidden="true" /> Reopen voting
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Reopen voting?</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-4">
            <DialogDescription>
              Reopening is an exception. The reason and the new closing time are kept in the activity log.
            </DialogDescription>
            <DateTimeField label="New closing time" value={closesAt} onChange={setClosesAt} notPast required />
            <TextAreaField
              label="Why is voting being reopened?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              required
            />
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              disabled={pending || !closesAt || reason.trim().length < 5}
              onClick={() =>
                startTransition(async () => {
                  const result = await runCommandAction(eventId, "reopen", { closesAt, reason });
                  notify(result, "Voting reopened.");
                  if (!result.error) setOpen(false);
                })
              }
            >
              {pending ? "Working…" : "Reopen voting"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The buttons that move an event on. Only the moves this state and this role allow are passed in. */
export function StateActions({
  eventId,
  commands,
  notes = [],
}: {
  eventId: string;
  commands: EventCommand[];
  /** Who will be able to vote and what to check, shown before voting opens. */
  notes?: OpeningNote[];
}) {
  const [pending, startTransition] = useTransition();
  const has = (command: EventCommand) => commands.includes(command);
  const run = (command: EventCommand) => () => runCommandAction(eventId, command);
  const quick = (command: EventCommand, success: string) => () =>
    startTransition(async () => notify(await runCommandAction(eventId, command), success));

  if (commands.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {has("open") && (
        <ConfirmButton
          title="Open voting now?"
          description={
            <div className="grid gap-3">
              <p>The ballot, the event name, who may vote and the quorum are locked from this moment.</p>
              <OpeningNotes notes={notes} />
            </div>
          }
          confirmLabel="Open voting"
          destructive={false}
          run={run("open")}
          successText="Voting is open."
        >
          <Play aria-hidden="true" /> Open voting
        </ConfirmButton>
      )}
      {has("pause") && (
        <Button type="button" variant="outline" disabled={pending} onClick={quick("pause", "Voting paused.")}>
          <Pause aria-hidden="true" /> Pause
        </Button>
      )}
      {has("resume") && (
        <Button type="button" disabled={pending} onClick={quick("resume", "Voting resumed.")}>
          <Play aria-hidden="true" /> Resume
        </Button>
      )}
      {has("close") && (
        <ConfirmButton
          variant="destructive"
          title="Close voting?"
          description="No more ballots are accepted. The ballots are sealed and the count becomes available."
          confirmLabel="Close voting"
          run={run("close")}
          successText="Voting closed."
        >
          <Square aria-hidden="true" /> Close voting
        </ConfirmButton>
      )}
      {has("finalize") && (
        <ConfirmButton
          title="Finalize the results?"
          description="This cannot be undone. The event can no longer be reopened or changed, and results are published to whoever its settings allow."
          confirmLabel="Finalize results"
          destructive={false}
          run={run("finalize")}
          successText="Results finalized."
        >
          <Lock aria-hidden="true" /> Finalize results
        </ConfirmButton>
      )}
      {has("reopen") && <ReopenButton eventId={eventId} />}
      {has("unschedule") && (
        <Button type="button" variant="outline" disabled={pending} onClick={quick("unschedule", "Back to draft.")}>
          <Undo2 aria-hidden="true" /> Remove schedule
        </Button>
      )}
    </div>
  );
}
