"use client";

import { useState, useTransition } from "react";
import { Ban, RotateCcw } from "lucide-react";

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
import { PlanSelect } from "@/features/plans/components/plan-select";
import type { PlanId } from "@/features/plans/rules/plans";

import { suspendOrganizationAction, unsuspendOrganizationAction } from "../actions/admin";
import { notify } from "@/components/shared/form-feedback";

/** What a platform admin can do to one organization: change its plan, suspend it, or lift a suspension. */
export function OrganizationControls({
  organizationId,
  name,
  plan,
  suspended,
}: {
  organizationId: string;
  name: string;
  plan: PlanId;
  suspended: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium">Plan</span>
        <PlanSelect organizationId={organizationId} name={name} plan={plan} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span className="text-sm">
          <span className="font-medium">{suspended ? "Suspended" : "Active"}</span>
          <span className="text-muted-foreground block text-xs">
            {suspended
              ? "Its dashboard and voting pages are blocked."
              : "Suspending blocks its dashboard and voting pages. Nothing is deleted."}
          </span>
        </span>
        {suspended ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(async () => notify(await unsuspendOrganizationAction(organizationId)))}
          >
            <RotateCcw aria-hidden="true" /> Lift suspension
          </Button>
        ) : (
          <Button type="button" variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
            <Ban aria-hidden="true" /> Suspend
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Suspend {name}?</DialogTitle>
            <DialogDescription>
              Its team cannot open the dashboard and voters cannot vote until you lift this. Ballots already cast are
              kept. The reason is shown to the team and saved in the platform log.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <TextAreaField
              label="Reason"
              rows={3}
              value={reason}
              maxLength={300}
              onChange={(event) => setReason(event.target.value)}
            />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || reason.trim().length < 3}
              onClick={() =>
                startTransition(async () => {
                  const result = await suspendOrganizationAction(organizationId, reason);
                  notify(result);
                  if (!result.error) {
                    setOpen(false);
                    setReason("");
                  }
                })
              }
            >
              {pending ? "Suspending…" : "Suspend organization"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
