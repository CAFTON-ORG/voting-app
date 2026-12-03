"use client";

import { useState, useTransition } from "react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { notify } from "@/components/shared/form-feedback";
import { TextField } from "@/components/shared/text-field";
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

import { closeOrganizationAction, leaveOrganizationAction } from "../actions/leave";

/** Leaving the team, and, for an owner, closing the organization. */
export function LeaveOrganization({
  name,
  canLeave,
  canClose,
}: {
  name: string;
  /** False for the only owner. */
  canLeave: boolean;
  canClose: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        {canLeave ? (
          <ConfirmButton
            variant="outline"
            className="w-fit"
            title={`Leave ${name}?`}
            description="You lose access right away. Someone on the team has to invite you to come back."
            confirmLabel="Leave"
            run={leaveOrganizationAction}
          >
            Leave this organization
          </ConfirmButton>
        ) : (
          <p className="text-muted-foreground text-sm">
            You are the only owner, so you cannot leave. Make someone else an owner first.
          </p>
        )}
      </div>
      {canClose && (
        <div className="grid gap-2 border-t pt-4">
          <p className="text-muted-foreground text-sm">
            Closing takes down the dashboard, your website and every voting page.
          </p>
          <Button type="button" variant="destructive" className="w-fit" onClick={() => setOpen(true)}>
            Close organization
          </Button>
        </div>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          setTyped("");
        }}
      >
        <DialogContent size="sm">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              startTransition(async () => notify(await closeOrganizationAction(typed)));
            }}
          >
            <DialogHeader>
              <DialogTitle>Close {name}?</DialogTitle>
            </DialogHeader>
            <DialogBody className="grid gap-4">
              <DialogDescription>
                Nobody can open it afterwards, and its address is not given to anyone else. Records are kept; only the
                Cafton team can reopen it.
              </DialogDescription>
              <TextField
                label={`Type “${name}” to confirm`}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
              />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={pending || typed.trim() !== name.trim()}>
                {pending ? "Closing…" : "Close organization"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
