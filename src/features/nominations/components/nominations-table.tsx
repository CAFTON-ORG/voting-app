"use client";

import { useTransition } from "react";
import { Check, UserRoundPlus } from "lucide-react";

import { DataTable, type Column } from "@/components/data-table/data-table";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { notify } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { decideNominationAction } from "../actions/nominations";
import type { NominationRow } from "../types/core";
import { NominationBadge } from "./nomination-status";

function Decide({ eventId, row }: { eventId: string; row: NominationRow }) {
  const [pending, startTransition] = useTransition();
  if (row.onBallot) return null;
  return (
    <span className="inline-flex items-center justify-end gap-1">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => startTransition(async () => notify(await decideNominationAction(eventId, row.id, "accept")))}
      >
        <Check aria-hidden="true" /> Accept<span className="sr-only"> {row.name}</span>
      </Button>
      {row.status === "pending" && (
        <ConfirmButton
          size="sm"
          variant="ghost"
          destructive={false}
          disabled={pending}
          title={`Decline ${row.name}?`}
          description="They are not added to the ballot. You can still accept them later, while the ballot can change."
          confirmLabel="Decline"
          run={() => decideNominationAction(eventId, row.id, "decline")}
        >
          Decline<span className="sr-only"> {row.name}</span>
        </ConfirmButton>
      )}
    </span>
  );
}

/** The names put forward for one event, those still waiting first. A row opens to show why. */
export function NominationsTable({
  eventId,
  rows,
  canDecide,
}: {
  eventId: string;
  rows: NominationRow[];
  /** While the ballot can still change. */
  canDecide: boolean;
}) {
  const columns: Column<NominationRow>[] = [
    {
      id: "name",
      header: "Nominee",
      className: "whitespace-normal",
      cell: (row) => (
        <div className="grid justify-items-start gap-0.5">
          <span className="font-medium">{row.name}</span>
          {row.subtitle && <span className="text-muted-foreground text-xs">{row.subtitle}</span>}
          <span className="text-muted-foreground text-xs md:hidden">For {row.question}</span>
          <span className="mt-1 sm:hidden">
            <NominationBadge status={row.status} />
          </span>
        </div>
      ),
    },
    { id: "question", header: "For", hideBelow: "md", className: "whitespace-normal", cell: (row) => row.question },
    { id: "status", header: "Status", hideBelow: "sm", cell: (row) => <NominationBadge status={row.status} /> },
    ...(canDecide
      ? [
          {
            id: "decide",
            header: "",
            align: "right" as const,
            cell: (row: NominationRow) => <Decide eventId={eventId} row={row} />,
          },
        ]
      : []),
  ];
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        caption="Nominations"
        detailLabel={(row) => `More about ${row.name}`}
        renderDetail={(row) => (
          <div className="grid gap-2 text-sm whitespace-normal">
            <p className="whitespace-pre-wrap">{row.statement || "No reason was given."}</p>
            <p className="text-muted-foreground text-xs break-all">Filed by {row.filedBy ?? "someone (erased)"}</p>
          </div>
        )}
        empty={
          <EmptyState
            icon={UserRoundPlus}
            title="No nominations yet"
            description="Names people put forward appear here for you to accept or decline."
          />
        }
      />
    </Card>
  );
}
