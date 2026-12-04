"use client";

import { useState, useTransition } from "react";

import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultsView } from "@/features/results/components/results-view";
import type { EventResults } from "@/features/results/repository/results";

import { resultsByReceiptAction } from "../actions/cast";
import { BallotsLine, ResultsOverview } from "./results-overview";

/**
 * Results for people who voted by access code: the receipt shows that they did. It is sent in the body of a request,
 * never in the address, where server logs, history and shared links would keep it beside the time and the visitor.
 */
export function ReceiptResults({ slug }: { slug: string }) {
  const [receipt, setReceipt] = useState("");
  const [error, setError] = useState<string>();
  const [results, setResults] = useState<EventResults | null>(null);
  const [pending, startTransition] = useTransition();

  if (results)
    return (
      <div className="grid gap-4">
        <p className="text-muted-foreground">
          <BallotsLine ballots={results.ballots} />.
        </p>
        <ResultsOverview results={results} />
        <ResultsView results={results} />
      </div>
    );

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardHeader>
        <CardTitle className="text-xl">Enter your receipt</CardTitle>
        <CardDescription>Results are for people who voted. Your receipt shows that you did.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!receipt.trim()) return setError("Enter your receipt code.");
            startTransition(async () => {
              const answer = await resultsByReceiptAction(slug, receipt);
              if (answer.results) setResults(answer.results);
              else setError(answer.error);
            });
          }}
        >
          <TextField
            label="Receipt"
            value={receipt}
            onChange={(event) => {
              setReceipt(event.target.value.toUpperCase());
              setError(undefined);
            }}
            required
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            placeholder="ABCD-EFGH-JKMN-PQRS"
            error={error}
            className="[&_input]:font-mono"
          />
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            {pending ? "Checking…" : "See the results"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
