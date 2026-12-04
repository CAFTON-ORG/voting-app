import { Check, Trophy, X } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Logo } from "@/components/shared/logo";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MOTION_LABEL, PASS_RULE_INFO, type Motion } from "@/features/events/rules/pass";
import { METHOD_INFO } from "@/features/events/rules/methods";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

import type { EventResults } from "../repository/results";
import { ContestInsights } from "./contest-insights";

type Contest = EventResults["contests"][number];
type Option = Contest["result"]["options"][number];

function valueLine(contest: Contest, option: Option) {
  if (contest.method === "score")
    return `${(option.average ?? 0).toFixed(2)} of ${contest.maxScore} from ${option.votes} rating${option.votes === 1 ? "" : "s"}`;
  const noun = contest.method === "ranked" ? "first choice" : "vote";
  return `${option.votes} ${noun}${option.votes === 1 ? "" : "s"} · ${option.share}%`;
}

const barWidth = (contest: Contest, option: Option) =>
  contest.method === "score" ? ((option.average ?? 0) / contest.maxScore) * 100 : option.share;

/** A choice's photo at list size: a small portrait, or the Cafton mark where there is none (as on choice cards). */
function ChoiceThumb({ src }: { src: string | null }) {
  return (
    <span className="bg-muted text-muted-foreground relative flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md text-xs font-semibold">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <Logo aria-hidden="true" className="text-foreground/25 h-5 w-auto" />
      )}
    </span>
  );
}

/** What a motion came to, said in words first. */
function Verdict({ motion }: { motion: Motion }) {
  const carried = motion.outcome === "carried";
  const Icon = carried ? Check : X;
  return (
    <div className="flex items-start gap-2.5">
      <Icon
        className={cn("mt-1 size-5 shrink-0", carried && "text-emerald-700 dark:text-emerald-400")}
        aria-hidden="true"
      />
      <div>
        <p className="text-lg font-semibold">{MOTION_LABEL[motion.outcome]}</p>
        <p className="text-muted-foreground">
          {motion.yes} for “{motion.forName}”, {motion.no} against. Needed:{" "}
          {PASS_RULE_INFO[motion.rule].label.toLowerCase()}.
        </p>
      </div>
    </div>
  );
}

/** Every question's count, the outcome first. The same view for the team and for the public page. */
export function ResultsView({ results }: { results: EventResults }) {
  if (results.contests.length === 0)
    return <EmptyState icon={Trophy} title="Nothing to count" description="This event had no questions." />;
  const { quorum } = results;
  return (
    <div className="grid gap-4">
      {quorum && (
        <p
          className={cn(
            "rounded-lg border p-3 text-sm font-medium",
            !quorum.met && "border-amber-600/50 bg-amber-500/10",
          )}
        >
          Quorum {quorum.met ? "met" : "not met"}: {quorum.cast} ballot{quorum.cast === 1 ? "" : "s"} cast,{" "}
          {quorum.needed} needed.
        </p>
      )}
      {results.contests.map((contest, index) => {
        const { result, motion } = contest;
        const rounds = result.rounds.length;
        return (
          <Card key={contest.id}>
            <CardHeader>
              <CardDescription>
                Question {index + 1} · {METHOD_INFO[contest.method].label} · {result.answered} ballot
                {result.answered === 1 ? "" : "s"} counted
                {result.abstained > 0 ? ` · ${result.abstained} abstained` : ""}
                {rounds > 1 ? ` · decided in round ${rounds}` : ""}
              </CardDescription>
              <CardTitle className="text-lg font-semibold">{contest.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {motion && <Verdict motion={motion} />}
              {result.tie && (
                <p className="rounded-lg border border-amber-600/50 bg-amber-500/10 p-3 text-sm font-medium">
                  There is a tie for a winning place. Break it by your organization&apos;s own rule.
                </p>
              )}
              {!motion &&
                (contest.method === "single" || contest.method === "multiple" || contest.method === "ranked") && (
                  <ContestInsights
                    options={[...result.options]
                      .sort((a, b) => b.votes - a.votes)
                      .map((option) => ({
                        id: option.id,
                        name: option.name,
                        votes: option.votes,
                        share: option.share,
                        winner: option.winner,
                        photo: publicMediaUrl(contest.images[option.id]),
                      }))}
                    answered={result.answered}
                    tie={result.tie}
                  />
                )}
              <ol className="divide-y">
                {result.options.map((option) => {
                  // With a threshold, the verdict above says what happened; no choice is crowned.
                  const winner = option.winner && !motion;
                  // The answer a carried motion needed takes the accent, so the bars agree with the verdict.
                  const carried = motion?.outcome === "carried" && option.name === motion.forName;
                  return (
                    <li
                      key={option.id}
                      className={cn("flex items-center gap-3 px-2 py-3", winner && "bg-primary/[0.07] rounded-lg")}
                    >
                      {contest.method !== "yes_no" && (
                        // A choice's picture as on its card: portrait, uncropped into a circle.
                        <ChoiceThumb src={publicMediaUrl(contest.images[option.id])} />
                      )}
                      <div className="grid min-w-0 flex-1 gap-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className={cn("text-base", winner && "font-semibold")}>{option.name}</span>
                            {winner && (
                              <StatusBadge tone="final">
                                <Trophy aria-hidden="true" /> Winner
                              </StatusBadge>
                            )}
                            {option.withdrawn && <StatusBadge tone="warning">Withdrawn</StatusBadge>}
                          </span>
                          <span className="text-muted-foreground text-sm tabular-nums">
                            {valueLine(contest, option)}
                          </span>
                        </div>
                        <div className="bg-muted h-2 overflow-hidden rounded-sm" aria-hidden="true">
                          <div
                            className={cn("h-full", winner || carried ? "bg-primary" : "bg-foreground/30")}
                            style={{ width: `${Math.min(100, barWidth(contest, option))}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {rounds > 1 && (
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">Round by round</summary>
                  <ol className="mt-3 grid gap-3 md:grid-cols-2">
                    {result.rounds.map((round, r) => (
                      <li key={r} className="rounded-lg border p-3">
                        <p className="font-medium">Round {r + 1}</p>
                        <ul className="text-muted-foreground mt-1">
                          {result.options
                            .filter((o) => o.id in round.counts)
                            .sort((a, b) => round.counts[b.id] - round.counts[a.id])
                            .map((o) => (
                              <li key={o.id} className="flex justify-between gap-3">
                                <span>
                                  {o.name}
                                  {round.eliminated.includes(o.id) ? " (eliminated)" : ""}
                                </span>
                                <span className="tabular-nums">{round.counts[o.id]}</span>
                              </li>
                            ))}
                        </ul>
                        {round.exhausted > 0 && (
                          <p className="text-muted-foreground mt-1">
                            {round.exhausted} ballot{round.exhausted === 1 ? "" : "s"} with no choice left.
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
