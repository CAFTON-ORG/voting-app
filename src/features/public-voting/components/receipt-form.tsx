"use client";

import { useState, useTransition } from "react";
import { CircleCheck, CircleX } from "lucide-react";

import { notify } from "@/components/shared/form-feedback";
import { TextField } from "@/components/shared/text-field";
import { STATUS_TONES } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { checkReceiptAction } from "../actions/cast";

/** Lets a voter confirm their ballot is in the box. The answer is only yes or no. */
export function ReceiptForm({ slug, initial = "" }: { slug: string; initial?: string }) {
  const [code, setCode] = useState(initial);
  const [found, setFound] = useState<boolean | null>(null);
  const [missing, setMissing] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!code.trim()) return setMissing(true);
        startTransition(async () => {
          const result = await checkReceiptAction(slug, code);
          if (result.error) {
            notify({ error: result.error });
            setFound(null);
          } else setFound(result.found);
        });
      }}
    >
      <TextField
        label="Receipt"
        value={code}
        onChange={(e) => {
          setCode(e.target.value.toUpperCase());
          setFound(null);
          setMissing(false);
        }}
        error={missing ? "Enter your receipt code." : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="ABCD-EFGH-JKMN-PQRS"
        maxLength={24}
        required
        className="[&_input]:font-mono"
      />
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Checking…" : "Check receipt"}
      </Button>
      <div role="status">
        {found === true && (
          <p className={cn("flex items-center gap-2 rounded-lg p-3 text-sm font-medium", STATUS_TONES.success)}>
            <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
            This ballot is recorded in this event.
          </p>
        )}
        {found === false && (
          <p className="flex items-center gap-2 rounded-lg border p-3 text-sm font-medium">
            <CircleX className="text-destructive size-5 shrink-0" aria-hidden="true" />
            No ballot matches that receipt. Check it for typing mistakes, then contact the organizer.
          </p>
        )}
      </div>
    </form>
  );
}
