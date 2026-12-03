"use client";

import { useActionState, useState, useTransition } from "react";
import { Copy, KeyRound, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormFeedback, notify } from "@/components/shared/form-feedback";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { removeVoterAction, renewCodeAction, updateVoterAction, type IssuedCode } from "../actions/voters";
import type { VoterRow } from "../repository/voters";

/** What may be done to the voters of one event just now. */
export interface VoterPowers {
  /** Correct a name, address or group: until voting ends, for someone who has not voted. */
  edit: boolean;
  /** Give one person a new code: access-code events, until voting ends. */
  newCode: boolean;
  /** Take someone off the list: only before voting opens. */
  remove: boolean;
}

function EditDialog({ voter, close }: { voter: VoterRow; close: () => void }) {
  const [state, action, pending] = useActionState(
    async (previous: Awaited<ReturnType<typeof updateVoterAction>>, data: FormData) => {
      const result = await updateVoterAction(voter.eventId, voter.id, previous, data);
      if (result.saved) {
        notify(result);
        close();
      }
      return result;
    },
    {},
  );
  return (
    <DialogContent size="sm">
      <form action={action}>
        <DialogHeader>
          <DialogTitle>Edit voter</DialogTitle>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <DialogDescription>Fix a spelling or an address. Their vote and code are not affected.</DialogDescription>
          <FormFeedback state={state} />
          <TextField label="Name" name="name" defaultValue={voter.name} maxLength={120} />
          <TextField label="Email" name="email" type="email" defaultValue={voter.email ?? ""} maxLength={254} />
          <TextField label="Group" name="group" defaultValue={voter.group} maxLength={60} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/** The new code, shown this once. */
function CodeDialog({ code, close }: { code: IssuedCode; close: () => void }) {
  return (
    <DialogContent size="sm">
      <DialogHeader>
        <DialogTitle>New code for {code.name || code.email || "this voter"}</DialogTitle>
      </DialogHeader>
      <DialogBody className="grid gap-3">
        <DialogDescription>
          Give it to them now: it cannot be shown again. Their old code no longer works.
        </DialogDescription>
        <p className="rounded-lg border border-dashed py-3 text-center font-mono text-xl font-semibold tracking-wider">
          {code.code}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code.code);
              notify({ saved: true }, "Code copied.");
            } catch {
              notify({ error: "Your browser blocked copying. Select the code and copy it." });
            }
          }}
        >
          <Copy aria-hidden="true" /> Copy
        </Button>
        <Button type="button" onClick={close}>
          Done
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

/** One voter's menu: edit, a new code, remove. */
export function VoterActions({ voter, powers }: { voter: VoterRow; powers: VoterPowers }) {
  const [open, setOpen] = useState<"edit" | "code" | "remove" | null>(null);
  const [code, setCode] = useState<IssuedCode | null>(null);
  const [pending, startTransition] = useTransition();
  const who = voter.name || voter.email || (voter.codeHint ? `code ending ${voter.codeHint}` : "voter");
  const canEdit = powers.edit && !voter.voted;
  const canRenew = powers.newCode && !voter.voted;
  if (!canEdit && !canRenew && !powers.remove) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label={`Actions for ${who}`}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="min-w-44">
          {canEdit && (
            <DropdownMenuItem onClick={() => setOpen("edit")}>
              <Pencil aria-hidden="true" /> Edit
            </DropdownMenuItem>
          )}
          {canRenew && (
            <DropdownMenuItem onClick={() => setOpen("code")}>
              <KeyRound aria-hidden="true" /> New code
            </DropdownMenuItem>
          )}
          {powers.remove && (
            <DropdownMenuItem variant="destructive" onClick={() => setOpen("remove")}>
              <Trash2 aria-hidden="true" /> Remove
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={open === "edit"} onOpenChange={(next) => !next && setOpen(null)}>
        {open === "edit" && <EditDialog voter={voter} close={() => setOpen(null)} />}
      </Dialog>
      <ConfirmDialog
        open={open === "code"}
        onOpenChange={(next) => !next && setOpen(null)}
        title={`Give ${who} a new code?`}
        description="For a lost or shared slip. The old code stops working at once; nobody else's changes."
        confirmLabel="Make a new code"
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            const result = await renewCodeAction(voter.eventId, voter.id);
            if (result.codes?.[0]) {
              setCode(result.codes[0]);
              setOpen(null);
            } else notify(result);
          })
        }
      />
      <Dialog open={code !== null} onOpenChange={(next) => !next && setCode(null)}>
        {code && <CodeDialog code={code} close={() => setCode(null)} />}
      </Dialog>
      <ConfirmDialog
        open={open === "remove"}
        onOpenChange={(next) => !next && setOpen(null)}
        title={`Remove ${who}?`}
        description="They will no longer be able to vote in this event."
        confirmLabel="Remove"
        destructive
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            const result = await removeVoterAction(voter.eventId, voter.id);
            notify(result);
            if (!result.error) setOpen(null);
          })
        }
      />
    </>
  );
}
