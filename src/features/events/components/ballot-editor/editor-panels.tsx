"use client";

import Link from "next/link";
import { UsersRound } from "lucide-react";

import { CopyLink } from "@/components/shared/copy-link";
import { Button } from "@/components/ui/button";

import type { AccessMode, ResultsVisibility } from "../../types/core";
import { DetailsForm, EligibilityForm, ScheduleForm } from "../event-forms";

/** Who may vote, and the number of ballots a motion needs. */
export function VotersPanel({
  eventId,
  access,
  allowedDomains,
  quorum,
  locked,
  voterCount,
  canSeeVoters,
}: {
  eventId: string;
  access: AccessMode;
  allowedDomains: string[];
  quorum: number | null;
  locked: boolean;
  voterCount: number;
  canSeeVoters: boolean;
}) {
  const listed = access === "list" || access === "code";
  return (
    <div className="grid gap-6">
      <EligibilityForm
        key={`${access}-${quorum}`}
        eventId={eventId}
        access={access}
        allowedDomains={allowedDomains}
        quorum={quorum}
        locked={locked}
      />
      {listed && canSeeVoters && (
        <div className="bg-card grid gap-3 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium">{access === "code" ? "Access codes" : "Voter list"}</p>
            <p className="text-muted-foreground text-sm">
              {voterCount === 0 ? "Nobody added yet." : `${voterCount.toLocaleString("en-US")} added.`}
            </p>
          </div>
          <Button
            variant="outline"
            className="w-fit"
            render={
              <Link href={`/events/${eventId}/voters`}>
                <UsersRound aria-hidden="true" /> {voterCount === 0 ? "Add voters" : "Manage voters"}
              </Link>
            }
          />
        </div>
      )}
    </div>
  );
}

export interface ScheduleSettings {
  opensAt: string;
  closesAt: string;
  live: boolean;
  timeZone: string;
}

/** When voting runs, what the vote is called and who sees the count. */
export function RulesPanel({
  eventId,
  details,
  schedule,
  nameLocked,
  finalized,
}: {
  eventId: string;
  details: {
    name: string;
    summary: string;
    description: string;
    resultsVisibility: ResultsVisibility;
    showTurnout: boolean;
  };
  /** Null when voting has ended or this member may not set times. */
  schedule: ScheduleSettings | null;
  nameLocked: boolean;
  finalized: boolean;
}) {
  return (
    <div className="grid gap-8">
      {schedule && (
        <section className="grid gap-3">
          <h3 className="text-sm font-semibold">Voting times</h3>
          <ScheduleForm key={`${schedule.live}-${schedule.closesAt}`} eventId={eventId} {...schedule} />
        </section>
      )}
      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">Name, wording and results</h3>
        {finalized ? (
          <p className="text-muted-foreground text-sm">Results are final, so the details cannot change.</p>
        ) : (
          <DetailsForm eventId={eventId} event={details} nameLocked={nameLocked} />
        )}
      </section>
    </div>
  );
}

/** The address voters use, as a link and a QR code. */
export function SharePanel({ url, qr, slug, isPublic }: { url: string; qr: string; slug: string; isPublic: boolean }) {
  return (
    <div className="grid gap-5">
      {!isPublic && (
        <p className="bg-card rounded-lg border p-4 text-sm">
          This address starts working when the event is scheduled or opened.
        </p>
      )}
      <CopyLink url={url} label="Open page" />
      <div className="grid justify-items-start gap-3">
        {/* A data address, drawn on the server: nothing about the event is sent to another service. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR code for the voting page" className="size-48 rounded-lg border bg-white" />
        <a
          href={qr}
          download={`${slug}-qr.png`}
          className="text-primary text-sm font-medium underline underline-offset-4"
        >
          Download the QR code
        </a>
      </div>
    </div>
  );
}
