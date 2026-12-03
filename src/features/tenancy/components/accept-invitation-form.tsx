"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { acceptInvitationAction, type AcceptState } from "../actions/invitations";
import { FormFeedback } from "@/components/shared/form-feedback";

const initial: AcceptState = {};

export function AcceptInvitationForm({ token, organizationName }: { token: string; organizationName: string }) {
  const [state, action, pending] = useActionState(acceptInvitationAction, initial);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="token" value={token} />
      <FormFeedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Joining…" : `Join ${organizationName}`}
      </Button>
    </form>
  );
}
