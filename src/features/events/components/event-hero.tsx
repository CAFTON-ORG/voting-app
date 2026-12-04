import { CalendarClock, Check } from "lucide-react";
import type { ReactNode } from "react";

import { Countdown } from "@/components/shared/countdown";
import { Sparkline } from "@/components/shared/sparkline";

import { BallotSplitRadial } from "./ballot-split-radial";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card } from "@/components/ui/card";
import { formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

import { missedOpening, STATE_DISPLAY } from "../rules/state";
import type { BallotTimeline } from "../repository/events";
import type { EventState } from "../types/core";

const STEPS = [
  { id: "draft", label: "Build" },
  { id: "scheduled", label: "Scheduled" },
  { id: "open", label: "Voting" },
  { id: "closed", label: "Count" },
  { id: "finalized", label: "Final" },
];

const AT: Record<EventState, number> = { draft: 0, scheduled: 1, open: 2, paused: 2, closed: 3, finalized: 5 };
const at0 = (state: EventState) => AT[state];

const HEADLINE: Record<EventState, string> = {
  draft: "Build your ballot, then open voting",
  scheduled: "Ready to open on schedule",
  open: "Voting is open",
  paused: "Voting is paused",
  closed: "Voting has closed. Check the count, then finalize",
  finalized: "Results are final",
};

/** Where an event stands in its life, with the clock that matters next. */
export function EventHero({
  state,
  opensAt,
  closesAt,
  timeZone,
  action,
  ballots = 0,
  timeline,
  dates,
  split,
}: {
  /** The next thing to do once there is no clock to watch, such as opening the results. */
  action?: ReactNode;
  state: EventState;
  opensAt: Date | null;
  closesAt: Date | null;
  timeZone: string;
  /** Ballots cast so far. */
  ballots?: number;
  /** How the ballots came in, drawn once there is no clock to watch. */
  timeline?: BallotTimeline;
  /** When each stage was reached, shown under it in the track. */
  dates?: { createdAt: Date; finalizedAt: Date | null };
  /** How the first question's ballots split, once voting has ended and the viewer may see results. */
  split?: { title: string; options: { name: string; votes: number }[] };
}) {
  const day = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone });
  const reached: (Date | null)[] = [
    dates?.createdAt ?? null,
    opensAt && at0(state) >= 1 ? opensAt : null,
    opensAt && at0(state) >= 2 ? opensAt : null,
    closesAt && at0(state) >= 3 ? closesAt : null,
    dates?.finalizedAt ?? null,
  ];
  const pointLabel = (at: string) =>
    timeline?.unit === "hour"
      ? new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", timeZone: "UTC" }).format(
          new Date(`${at}:00Z`),
        )
      : new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(
          new Date(`${at}T00:00:00Z`),
        );
  const missed = missedOpening({ state, opensAt });
  const next =
    state === "scheduled" && opensAt && !missed
      ? { at: opensAt, label: "Opens in" }
      : state === "open" && closesAt
        ? { at: closesAt, label: "Closes in" }
        : null;
  const at = AT[state];
  const display = STATE_DISPLAY[state];
  return (
    <Card role="region" aria-label="Progress of this event" className="@container gap-0 overflow-hidden py-0">
      <div
        className={cn(
          "grid gap-6 p-5 sm:p-6",
          // Beside the headline only when the card has room for both; a wide chart panel needs more of it.
          split && !next
            ? "@5xl:grid-cols-[minmax(16rem,1fr)_auto] @5xl:items-center"
            : "@2xl:grid-cols-[minmax(16rem,1fr)_auto] @2xl:items-center",
        )}
      >
        <div className="grid content-start gap-3">
          <StatusBadge tone={missed ? "warning" : display.tone} className="justify-self-start">
            {missed ? "Did not open" : display.label}
          </StatusBadge>
          <div className="grid gap-1.5">
            <h2 className="font-display text-xl font-semibold text-balance sm:text-2xl">
              {missed ? "Voting did not open" : HEADLINE[state]}
            </h2>
            <p className="text-muted-foreground flex items-start gap-2">
              <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {missed
                  ? `It was due ${formatMoment(opensAt!, timeZone)}. Finish what is missing, then open voting or set new times.`
                  : next
                    ? `${state === "open" ? "Closing" : "Opening"} ${formatMoment(next.at, timeZone)}`
                    : closesAt
                      ? `Closing time: ${formatMoment(closesAt, timeZone)}`
                      : "No closing time is set."}
              </span>
            </p>
          </div>
        </div>
        {next ? (
          <Countdown target={next.at.toISOString()} label={next.label} variant="tiles" className="w-full @2xl:w-80" />
        ) : timeline && timeline.points.length > 1 ? (
          // Once the clock has stopped: how the ballots split, what came in, and how.
          <div
            className={cn(
              "bg-muted/50 grid w-full gap-4 rounded-xl p-4",
              split ? "@xl:grid-cols-[15rem_minmax(0,1fr)] @5xl:w-[38rem]" : "@2xl:w-96",
            )}
          >
            {split && <BallotSplitRadial title={split.title} ballots={ballots} options={split.options} />}
            <div className="grid content-start gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="grid gap-0.5">
                  <p className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">Ballots</p>
                  <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums">{ballots}</p>
                </div>
                {action}
              </div>
              <Sparkline
                label={`Ballots per ${timeline.unit}`}
                unit=" ballots"
                data={timeline.points.map((p) => ({ label: pointLabel(p.at), value: p.ballots }))}
              />
              {timeline.peak && (
                <p className="text-muted-foreground text-xs">
                  Busiest {timeline.unit}:{" "}
                  <span className="text-foreground font-medium">{pointLabel(timeline.peak.at)}</span>,{" "}
                  {timeline.peak.ballots} ballots
                </p>
              )}
            </div>
          </div>
        ) : (
          action
        )}
      </div>

      {/* The life of an event as one track: finished stretches filled, the current one marked, later ones faint. */}
      <nav aria-label="Stages" className="bg-muted/40 border-t px-5 py-4 sm:px-6">
        <ol className="grid grid-cols-5 gap-2">
          {STEPS.map((step, index) => {
            const done = index < at;
            const current = index === at;
            return (
              <li
                key={step.id}
                aria-current={current ? "step" : undefined}
                className="grid min-w-0 content-start gap-2"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1 rounded-full",
                    done ? "bg-foreground" : current ? "bg-foreground/45" : "bg-foreground/10",
                  )}
                />
                <span
                  className={cn(
                    "flex min-w-0 items-center gap-1.5 text-sm",
                    current ? "text-foreground font-semibold" : done ? "text-foreground/80" : "text-muted-foreground",
                  )}
                >
                  {done ? (
                    <Check className="size-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-xs tabular-nums">{index + 1}</span>
                  )}
                  <span className={cn(current ? "whitespace-nowrap" : "hidden truncate sm:inline")}>{step.label}</span>
                  {done && <span className="sr-only">(done)</span>}
                </span>
                {reached[index] && (done || current) && (
                  <span className="text-muted-foreground hidden text-xs tabular-nums sm:block">
                    {day.format(reached[index]!)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </Card>
  );
}
