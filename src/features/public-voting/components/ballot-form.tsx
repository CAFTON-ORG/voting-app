"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download, KeyRound, Pencil, Printer, ShieldCheck } from "lucide-react";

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
import { BallotProgress } from "./ballot-progress";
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
  const done = contests.map((c) => problemWith(c, answerOf(c.id)) === null);
  const goTo = (next: Step, contestId?: string) => {
    setStep(next);
    if (!contestId) return window.scrollTo({ top: 0 });
    // Back from the review to one question: wait for the ballot to be drawn again, then bring that question into view.
    requestAnimationFrame(() => document.getElementById(`contest-${contestId}`)?.scrollIntoView({ block: "start" }));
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
      <Card className="mx-auto w-full max-w-lg">
        <CardHeader>
          <span className="bg-primary/10 text-primary mb-2 flex size-11 items-center justify-center rounded-xl">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <CardTitle className="text-xl">Enter your access code</CardTitle>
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
              className="[&_input]:h-12 [&_input]:text-center [&_input]:font-mono [&_input]:text-lg [&_input]:tracking-[0.12em]"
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

        {/* The receipt as a ticket: what it is for, the code, and when, torn along a dashed line. */}
        <div className="bg-card shadow-card relative w-full max-w-md rounded-2xl text-left">
          <div className="flex items-start justify-between gap-3 px-5 pt-5">
            <span className="grid min-w-0 gap-0.5">
              <span className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">
                Ballot receipt
              </span>
              <span className="truncate font-semibold tracking-tight">{eventName}</span>
            </span>
            <ShieldCheck className="text-primary size-6 shrink-0" aria-hidden="true" />
          </div>
          <div className="px-5 pt-5 pb-6">
            <p className="font-mono text-[1.65rem] leading-none font-semibold tracking-[0.08em] break-all sm:text-3xl">
              {receipt}
            </p>
          </div>
          {/* The tear: two notches in the page's color and a dashed line between them. */}
          <div aria-hidden="true" className="relative h-0 border-t border-dashed">
            <span className="bg-background absolute -top-2.5 -left-2.5 size-5 rounded-full shadow-[inset_-1px_0_0_var(--border)]" />
            <span className="bg-background absolute -top-2.5 -right-2.5 size-5 rounded-full shadow-[inset_1px_0_0_var(--border)]" />
          </div>
          <dl className="text-muted-foreground grid grid-cols-2 gap-3 px-5 py-4 text-xs">
            <div className="grid gap-0.5">
              <dt>Cast</dt>
              <dd className="text-foreground font-medium">{castAt || "Just now"}</dd>
            </div>
            <div className="grid gap-0.5 text-right">
              <dt>Shows</dt>
              <dd className="text-foreground font-medium">That it was recorded, not your choices</dd>
            </div>
          </dl>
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
        <div className="grid gap-1">
          <h2 className="font-display text-3xl font-semibold">Check your ballot</h2>
          <p className="text-muted-foreground">Nothing is sent until you press Submit.</p>
        </div>
        <Card className="py-0">
          <ol className="divide-y">
            {contests.map((contest, index) => (
              <li key={contest.id} className="grid gap-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="grid gap-0.5">
                    <span className="text-muted-foreground text-xs font-semibold tabular-nums">
                      Question {index + 1} of {contests.length}
                    </span>
                    <span className="font-semibold">{contest.title}</span>
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    onClick={() => goTo("ballot", contest.id)}
                  >
                    <Pencil aria-hidden="true" /> Change<span className="sr-only"> {contest.title}</span>
                  </Button>
                </div>
                <ul className="grid gap-2">
                  {summaryOf(contest, answerOf(contest.id)).map(({ line, option }) => (
                    <li key={line} className="flex items-center gap-3">
                      {option && contest.method !== "yes_no" && (option.imagePath || layout === "cards") ? (
                        <ChoicePhoto option={option} className="w-11 shrink-0 rounded-md text-[0.6rem]" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full"
                        >
                          <Check className="size-4" strokeWidth={3} />
                        </span>
                      )}
                      <span className="min-w-0">
                        {option && contest.method !== "yes_no" && (
                          <span className="text-muted-foreground block text-xs tabular-nums">No. {option.number}</span>
                        )}
                        <span className="block font-medium">{line}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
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
      {contests.map((contest, index) => {
        const answer = answerOf(contest.id);
        const props = { contest, answer, set: set(contest.id) };
        return (
          <Card key={contest.id} id={`contest-${contest.id}`} className="scroll-mt-20">
            <CardHeader>
              <p className="text-muted-foreground flex items-center gap-2 text-sm font-semibold">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs tabular-nums transition-colors",
                    done[index] ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                  )}
                >
                  {done[index] ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
                </span>
                Question {index + 1} of {contests.length}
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
                <label className="has-focus-visible:ring-ring hover:bg-muted/50 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-dashed p-3 transition-colors has-focus-visible:ring-2">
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
      <div className="bg-card sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border sm:shadow-[0_0_0_1px_oklch(0_0_0/0.04),0_12px_32px_-16px_oklch(0_0_0/0.35)]">
        <BallotProgress done={done} />
        <Button type="button" size="lg" className="h-12 grow text-base sm:grow-0 sm:px-8" onClick={review}>
          Review my ballot
        </Button>
      </div>
    </div>
  );
}
