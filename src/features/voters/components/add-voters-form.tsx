"use client";

import { useActionState, useState, useTransition } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { FormFeedback, notify } from "@/components/shared/form-feedback";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadCsv } from "@/lib/download-csv";

import { addVotersAction, reissueCodesAction, type IssuedCode, type VotersState } from "../actions/voters";

const initial: VotersState = {};

/** New codes, shown once. Only their hashes are stored, so leaving the page loses them. */
function CodeSheet({ codes, address, eventName }: { codes: IssuedCode[]; address: string; eventName: string }) {
  return (
    <Card className="border-primary">
      <CardHeader>
        <CardTitle>{codes.length} access codes</CardTitle>
        <CardDescription>
          Download or print them now. They cannot be shown again, only replaced. Give each voter one code.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button
            type="button"
            onClick={() =>
              downloadCsv(
                "access-codes.csv",
                ["Name", "Email", "Code", "Vote at"],
                codes.map((c) => [c.name, c.email ?? "", c.code, address]),
              )
            }
          >
            <Download aria-hidden="true" /> Download CSV
          </Button>
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer aria-hidden="true" /> Print slips
          </Button>
        </div>
        <ul className="print-slips grid max-h-96 gap-2 overflow-auto sm:grid-cols-2 xl:grid-cols-3">
          {codes.map((c) => (
            <li key={c.code} className="grid gap-0.5 rounded-lg border border-dashed p-3 text-sm">
              <span className="text-muted-foreground truncate text-xs">{eventName}</span>
              <span className="truncate">{c.name || c.email || "Voter"}</span>
              <span className="font-mono text-base font-semibold">{c.code}</span>
              <span className="text-muted-foreground text-xs break-all">{address}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function AddVotersForm({
  eventId,
  eventName,
  byCode,
  address,
}: {
  eventId: string;
  eventName: string;
  byCode: boolean;
  /** Where voters go to vote, printed on each code slip. */
  address: string;
}) {
  const [state, action, pending] = useActionState(addVotersAction.bind(null, eventId), initial);
  const [reissued, setReissued] = useState<IssuedCode[] | null>(null);
  const [, startTransition] = useTransition();
  const codes = reissued ?? state.codes;
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Add voters</CardTitle>
          <CardDescription>
            {byCode
              ? "Paste names (an email is optional), or just say how many codes you need."
              : "Paste one person per line: email, or name, email, group. A spreadsheet can be pasted as it is."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} onSubmit={() => setReissued(null)} className="grid gap-4">
            <FormFeedback state={state} />
            <TextAreaField
              label="Voters"
              name="voters"
              rows={6}
              placeholder={
                byCode
                  ? "Maria Santos\nJuan Dela Cruz, juan@example.com, Block A"
                  : "Maria Santos, maria@school.edu, BSIT 3"
              }
            />
            <TextField
              label="Or choose a CSV file"
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              hint="Its rows appear in the box above, so you can check them before adding."
              onChange={async (event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                const box = input.form?.elements.namedItem("voters");
                if (!file || !(box instanceof HTMLTextAreaElement)) return;
                if (file.size > 600_000) notify({ error: "That file is too large. Split it into smaller files." });
                else box.value = await file.text();
                input.value = "";
              }}
            />
            {byCode && (
              <TextField
                label="Or make this many unnamed codes"
                name="count"
                type="number"
                min={0}
                max={5000}
                placeholder="0"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Adding…" : "Add voters"}
              </Button>
              {byCode && (
                <ConfirmButton
                  variant="outline"
                  title="Replace unused codes?"
                  description="Everyone who has not voted gets a new code, and their old code stops working."
                  confirmLabel="Make new codes"
                  run={async () => {
                    const result = await reissueCodesAction(eventId);
                    if (result.codes) startTransition(() => setReissued(result.codes!));
                    else notify(result);
                    return result;
                  }}
                >
                  <RefreshCw aria-hidden="true" /> Replace unused codes
                </ConfirmButton>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
      {codes && codes.length > 0 && <CodeSheet codes={codes} address={address} eventName={eventName} />}
    </div>
  );
}
