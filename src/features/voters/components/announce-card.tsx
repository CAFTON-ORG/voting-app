"use client";

import { Megaphone } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { messageVotersAction } from "../actions/messages";

/** One email to the voter list saying the results can be read. */
export function AnnounceCard({
  eventId,
  due,
  votersOnly,
  configured,
}: {
  eventId: string;
  /** How many the button would email now. */
  due: number;
  /** Results are shown only to people who voted, so only they are told. */
  votersOnly: boolean;
  configured: boolean;
}) {
  const people = due === 1 ? "1 person" : `${due.toLocaleString("en-US")} people`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tell your voters</CardTitle>
        <CardDescription>
          {votersOnly ? "Emails everyone who voted" : "Emails the voter list"} a link to the results.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!configured ? (
          <p className="text-muted-foreground text-sm">
            Email is not set up on this server, so share the results link yourself.
          </p>
        ) : due === 0 ? (
          <p className="text-muted-foreground text-sm">
            Everyone due this email has been sent it or is waiting for it.
          </p>
        ) : (
          <ConfirmButton
            className="w-fit"
            destructive={false}
            title="Email the results?"
            description={`${people} get one email with a link to the results.`}
            confirmLabel="Send"
            run={() => messageVotersAction(eventId, "results")}
          >
            <Megaphone aria-hidden="true" /> Email {people}
          </ConfirmButton>
        )}
      </CardContent>
    </Card>
  );
}
