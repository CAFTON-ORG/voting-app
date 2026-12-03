"use client";

import { Eraser } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";

import { eraseVoterDetailsAction } from "../actions/voters";

export function EraseVoterDetails({ eventId }: { eventId: string }) {
  return (
    <ConfirmButton
      variant="destructive"
      title="Erase voter details?"
      description="Names, email addresses and code endings are removed from this event, and so is who filed each nomination. The count, turnout by group and receipts stay. Voters can no longer open results meant only for people who voted. This cannot be undone."
      confirmLabel="Erase details"
      run={() => eraseVoterDetailsAction(eventId)}
    >
      <Eraser aria-hidden="true" /> Erase names and emails
    </ConfirmButton>
  );
}
