"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download, Printer } from "lucide-react";

import { notify } from "@/components/shared/form-feedback";
import { TextField } from "@/components/shared/text-field";
import { STATUS_TONES } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { instruction } from "@/features/events/rules/methods";
import type { ChoiceLayout } from "@/features/events/rules/page";
import type { ContestView, OptionView } from "@/features/events/types/core";

import { castBallotAction, checkCodeAction } from "../actions/cast";
import { emptyAnswer, problemWith, toSelections, type Answer } from "../rules/ballot";
import { BallotChoices } from "./ballot-choices";
import { ChoicePhoto } from "./choice-card";

/** What the voter chose for one contest, in words, for the review step. */
function summaryOf(contest: ContestView, answer: Answer): { line: string; option?: OptionView }[] {
  if (answer.abstain) return [{ line: "Abstain" }];
  const find = (id: string) => contest.options.find((o) => o.id === id);
  const name = (id: string) => find(id)?.name ?? "";
  if (contest.method === "score")
    return Object.entries(answer.scores).map(([id, s]) => ({ line: `${name(id)}: ${s}`, option: find(id) }));
  return answer.picked.map((id, i) => ({
    line: contest.method === "ranked" ? `${i + 1}. ${name(id)}` : name(id),
    option: find(id),
  }));
}

type Step = "code" | "ballot" | "review" | "done";

/**
 * The whole ballot: an access code first where the event needs one, one card per question, a review, and a receipt.
 * Nothing is sent until the voter confirms on the review step.
 */
export function BallotForm({
  slug,
  contests,
  needsCode,
  voterLine,
  blocked,
  layout,
  eventName,
}: {
  slug: string;
  contests: ContestView[];
  needsCode: boolean;
  /** Who is voting, shown above the ballot. */
  voterLine?: string;
  /**
   * Why no ballot can be cast now (not open, already voted, not eligible). It is passed in rather than rendered in
   * place of this form: casting refreshes the page, which then reports "already voted", and the form has to stay
   * mounted to keep showing the receipt it can never fetch again.
   */
  blocked?: ReactNode;
  /** Choices as photo cards or as a list. */
  layout: ChoiceLayout;
  /** Named on the receipt. */
  eventName: string;
}) {
  const [step, setStep] = useState<Step>(needsCode ? "code" : "ballot");
  const [code, setCode] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState("");
  const [castAt, setCastAt] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  // A half-filled ballot is kept nowhere (the next person at a shared computer must not see it), so leaving the page
  // asks first.
  const unsent = step !== "done" && Object.keys(answers).length > 0 && !blocked;
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent]);

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(receipt);
      setCopied(true);
    } catch {
      notify({ error: "Your browser blocked copying. Write the receipt down instead." });
    }
  }

  /** The receipt as a small text file, for a phone's downloads or a computer's. */
  function saveReceipt() {
    const text = `Receipt: ${receipt}\nCheck it at ${window.location.origin}/vote/${slug}/receipt\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt-${slug}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const answerOf = (id: string) => answers[id] ?? emptyAnswer();
  const set = (id: string) => (next: Answer) => {
    setAnswers((current) => ({ ...current, [id]: next }));
    setProblems((current) => ({ ...current, [id]: "" }));
  };
  const answered = contests.filter((c) => problemWith(c, answerOf(c.id)) === null).length;
  const goTo = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  function review() {
    const found: Record<string, string> = {};
    for (const contest of contests) {
      const problem = problemWith(contest, answerOf(contest.id));
      if (problem) found[contest.id] = problem;
    }
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`contest-${first}`)?.scrollIntoView({ block: "start" });
      notify({ error: "Some questions need your attention." });
      return;
    }
    goTo("review");
  }

  if (blocked && step !== "done") return <>{blocked}</>;

  if (step === "code")
    return (
      <Card>
        <CardHeader>
          <CardTitle>Enter your access code</CardTitle>
          <CardDescription>It is on the slip or message the organizer gave you. It works once.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await checkCodeAction(slug, code);
                if (result.ok) goTo("ballot");
                else notify({ error: result.error });
              });
            }}
          >
            <TextField
              label="Access code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="ABCDE-FGHJK"
              maxLength={20}
              required
              className="[&_input]:font-mono"
            />
            <Button type="submit" size="lg" className="h-12 text-base" disabled={pending || !code.trim()}>
              {pending ? "Checking…" : "Open my ballot"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );

  if (step === "done")
    return (
      <div role="status" className="grid justify-items-center gap-6 py-4 text-center">
        <span className={cn("flex size-16 items-center justify-center rounded-full", STATUS_TONES.success)}>
          <Check className="size-8" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <div className="grid max-w-md gap-2">
          <h2 className="font-display text-3xl font-semibold">Your vote is in</h2>
          <p className="text-muted-foreground text-pretty">
            Keep your receipt to check later that your ballot was counted. It never shows what you chose, and it cannot
            be shown to you again.
          </p>
        </div>

        {/* The receipt as a ticket: what it is for, the code, and when. */}
        <div className="bg-card shadow-card w-full max-w-md overflow-hidden rounded-2xl text-left">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 text-sm">
            <span className="font-semibold tracking-tight">{eventName}</span>
            <span className="text-muted-foreground">Receipt</span>
          </div>
          <div className="px-5 py-5">
            <p className="font-mono text-[1.65rem] leading-none font-semibold tracking-[0.08em] sm:text-3xl">
              {receipt}
            </p>
          </div>
          <div className="text-muted-foreground flex items-center justify-between gap-3 border-t border-dashed px-5 py-3 text-xs">
            <span>{castAt ? `Cast ${castAt}` : "Cast just now"}</span>
            <span>No choices are stored with it</span>
          </div>
        </div>

        <div className="grid w-full max-w-md grid-cols-3 gap-2 print:hidden">
          <Button type="button" variant="outline" className="h-11" onClick={copyReceipt}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? "Copied" : "Copy"}
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={saveReceipt}>
            <Download aria-hidden="true" /> Save
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => window.print()}>
            <Printer aria-hidden="true" /> Print
          </Button>
        </div>
        <div className="grid w-full max-w-md gap-3 print:hidden">
          <Button size="lg" className="h-12 text-base" render={<Link href={`/vote/${slug}`}>Back to the event</Link>} />
          {/* The page to check it on, without the receipt: an address is kept by servers and browsers. */}
          <Link
            href={`/vote/${slug}/receipt`}
            className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
          >
            Check a receipt later
          </Link>
        </div>
      </div>
    );

  if (step === "review")
    return (
      <div className="grid gap-4">
        <h2 className="font-display text-3xl font-semibold">Check your ballot</h2>
        <Card>
          <CardContent className="grid gap-4">
            {contests.map((contest) => (
              <div key={contest.id} className="grid gap-1 border-b pb-4 last:border-b-0 last:pb-0">
                <h3 className="text-muted-foreground text-sm">{contest.title}</h3>
                {summaryOf(contest, answerOf(contest.id)).map(({ line, option }) => (
                  <div key={line} className="flex items-center gap-3">
                    {option && layout === "cards" && contest.method !== "yes_no" && (
                      <ChoicePhoto option={option} className="w-12 shrink-0 rounded-md text-xs" />
                    )}
                    <p className="font-medium">{line}</p>
                  </div>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
        <p className="text-muted-foreground text-sm">You cannot change your ballot after you submit it.</p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            type="button"
            size="lg"
            className="h-12 text-base sm:flex-1"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await castBallotAction(slug, {
                  selections: toSelections(contests, answers),
                  ...(needsCode ? { code } : {}),
                });
                if (result.ok) {
                  setReceipt(result.receipt);
                  setCastAt(
                    new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(
                      new Date(result.castAt),
                    ),
                  );
                  goTo("done");
                } else notify({ error: result.error });
              })
            }
          >
            {pending ? "Submitting…" : "Submit my vote"}
          </Button>
          <Button type="button" variant="outline" size="lg" className="h-12" onClick={() => goTo("ballot")}>
            <ArrowLeft aria-hidden="true" /> Change my choices
          </Button>
        </div>
      </div>
    );

  return (
    <div className="grid gap-4">
      {voterLine && <p className="text-muted-foreground text-sm">{voterLine}</p>}
      {contests.map((contest) => {
        const answer = answerOf(contest.id);
        const props = { contest, answer, set: set(contest.id) };
        return (
          <Card key={contest.id} id={`contest-${contest.id}`} className="scroll-mt-20">
            <CardHeader>
              <p className="text-muted-foreground text-sm font-semibold">
                Question {contests.indexOf(contest) + 1} of {contests.length}
              </p>
              <CardTitle className="text-xl font-semibold">{contest.title}</CardTitle>
              <CardDescription>
                {contest.description ? `${contest.description} ` : ""}
                {instruction(contest)}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {problems[contest.id] && (
                <p role="alert" className="text-destructive text-sm font-medium">
                  {problems[contest.id]}
                </p>
              )}
              <BallotChoices {...props} layout={layout} />
              {contest.allowAbstain && (
                <label className="has-focus-visible:ring-ring flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-dashed p-3 has-focus-visible:ring-2">
                  <input
                    type="checkbox"
                    checked={answer.abstain}
                    onChange={(e) => set(contest.id)({ ...emptyAnswer(), abstain: e.target.checked })}
                    className="accent-primary size-5"
                  />
                  <span className="text-sm font-medium">Abstain from this question</span>
                </label>
              )}
            </CardContent>
          </Card>
        );
      })}
      <div className="bg-card sticky bottom-0 z-10 -mx-4 grid gap-2 border-t px-4 py-3 sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span role="status">
            <span className="font-semibold tabular-nums">{answered}</span> of {contests.length} answered
          </span>
          <span className="bg-muted h-1.5 w-32 overflow-hidden rounded-sm sm:w-48" aria-hidden="true">
            <span
              className="bg-primary block h-full transition-all"
              style={{ width: `${(answered / Math.max(1, contests.length)) * 100}%` }}
            />
          </span>
        </div>
        <Button type="button" size="lg" className="h-12 text-base" onClick={review}>
          Review my ballot
        </Button>
      </div>
    </div>
  );
}
