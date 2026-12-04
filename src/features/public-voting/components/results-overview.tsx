import { Crown, Gavel, Scale } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { MOTION_LABEL } from "@/features/events/rules/pass";
import type { EventResults } from "@/features/results/repository/results";
import { formatNumber } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Contest = EventResults["contests"][number];

/** A choice's photo at spotlight size, or the Cafton mark where there is none (as on the choice cards). */
function Portrait({ path, className }: { path: string | null | undefined; className?: string }) {
  const src = publicMediaUrl(path ?? null);
  return (
    <span
      className={cn("bg-muted relative flex shrink-0 items-center justify-center overflow-hidden", className)}
      style={src ? undefined : { backgroundColor: "color-mix(in oklab, var(--primary) 9%, var(--muted))" }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <Logo aria-hidden="true" className="text-foreground/25 h-7 w-auto" />
      )}
    </span>
  );
}

/** One question's outcome in a line or two: the motion's verdict, the winner(s), or a tie. */
function outcomeOf(contest: Contest) {
  const { result, motion } = contest;
  if (motion)
    return {
      icon: Gavel,
      eyebrow: "Motion",
      headline: MOTION_LABEL[motion.outcome],
      detail: `${formatNumber(motion.yes)} for, ${formatNumber(motion.no)} against`,
      photo: null,
    };
  const winners = result.options.filter((o) => o.winner);
  if (winners.length === 0)
    return {
      icon: Scale,
      eyebrow: result.tie ? "Tied" : "No winner",
      headline: result.tie ? "A tie for a winning place" : "No votes counted",
      detail: result.tie ? "Broken by the organization's own rule" : "",
      photo: null,
    };
  const first = winners[0];
  const detail =
    contest.method === "score"
      ? `${(first.average ?? 0).toFixed(2)} of ${contest.maxScore} on average`
      : `${formatNumber(first.votes)} ${contest.method === "ranked" ? "first choices" : "votes"} · ${first.share}%`;
  return {
    icon: Crown,
    eyebrow: winners.length > 1 ? `${winners.length} winners` : "Winner",
    headline: winners.map((w) => w.name).join(", "),
    detail: winners.length > 1 ? "" : detail,
    photo: contest.images[first.id] ?? null,
    hasPhoto: true,
  };
}

/**
 * The top of a published results page: how many ballots were sealed, then one spotlight per question with who won and
 * by how much. The full count for each question, with its vote-split chart, follows in `ResultsView`.
 */
export function ResultsOverview({ results }: { results: EventResults }) {
  if (results.contests.length === 0) return null;
  return (
    <section aria-label="Outcome at a glance" className="@container grid gap-3">
      <ul className={cn("grid gap-3", results.contests.length > 1 && "@xl:grid-cols-2")}>
        {results.contests.map((contest, index) => {
          const outcome = outcomeOf(contest);
          const Icon = outcome.icon;
          return (
            <li key={contest.id} className="bg-card shadow-card flex min-w-0 gap-4 overflow-hidden rounded-2xl p-3">
              {"hasPhoto" in outcome ? (
                <Portrait path={outcome.photo} className="aspect-[4/5] w-20 self-stretch rounded-xl @md:w-24" />
              ) : (
                <span className="bg-muted flex aspect-square w-14 shrink-0 items-center justify-center self-center rounded-xl">
                  <Icon className="text-foreground/70 size-6" aria-hidden="true" />
                </span>
              )}
              <div className="grid min-w-0 content-center gap-1 py-1 pr-1">
                <p className="text-muted-foreground truncate text-xs">
                  Question {index + 1} · {contest.title}
                </p>
                <p className="text-primary flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] uppercase">
                  <Icon className="size-3.5" aria-hidden="true" />
                  {outcome.eyebrow}
                </p>
                <p className="font-display text-lg leading-tight font-semibold text-balance">{outcome.headline}</p>
                {outcome.detail && <p className="text-muted-foreground text-sm tabular-nums">{outcome.detail}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "1,204 sealed ballots", the line under a results page's title. */
export function BallotsLine({ ballots }: { ballots: number }) {
  return (
    <span className="tabular-nums">
      {formatNumber(ballots)} sealed ballot{ballots === 1 ? "" : "s"}
    </span>
  );
}
