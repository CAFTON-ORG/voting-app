import Link from "next/link";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { EventThumb } from "@/components/shared/event-thumb";
import { Sparkline } from "@/components/shared/sparkline";
import { Ring } from "@/components/shared/stat-visuals";

import { deadlineLine } from "../rules/deadline";
import { ACCESS_INFO } from "../rules/methods";
import { templateOf } from "../rules/templates";
import type { EventSummary } from "../types/core";
import { EventBadge } from "./event-badge";

const count = (n: number, noun: string) => `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`;

/** One event as a card: its name, where it stands, how many have voted and what to do next. The whole card opens it. */
export function EventCard({
  event,
  activity,
}: {
  event: EventSummary;
  /** Ballots per day over its voting, for the small trend (events without a voter list). */
  activity?: { day: string; ballots: number }[];
}) {
  const dayLabel = (day: string) =>
    new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(
      new Date(`${day}T00:00:00Z`),
    );
  const ended = event.state === "closed" || event.state === "finalized";
  const editable = event.state === "draft" || event.state === "scheduled";
  const turnout =
    !editable && event.voters > 0 ? Math.min(100, Math.round((event.ballots / event.voters) * 100)) : null;
  const next = editable
    ? { href: `/events/${event.id}/builder`, label: "Edit ballot" }
    : ended
      ? { href: `/events/${event.id}/results`, label: "Results" }
      : { href: `/events/${event.id}`, label: "Manage" };
  // A ballot built from nothing has no kind to name, so it says who may vote instead.
  const kind = event.template === "blank" ? ACCESS_INFO[event.access].label : templateOf(event.template).label;
  const progress = editable
    ? [count(event.questions, "question"), event.voters > 0 ? `${count(event.voters, "voter")} listed` : ""]
        .filter(Boolean)
        .join(" · ")
    : turnout === null
      ? count(event.ballots, "ballot")
      : `${event.ballots.toLocaleString("en-US")} of ${event.voters.toLocaleString("en-US")} voted (${turnout}%)`;
  return (
    <Card className="relative pt-0 transition-shadow hover:shadow-[0_0_0_1px_var(--border),0_8px_24px_-12px_oklch(0_0_0/0.18)]">
      <EventThumb theme={event.theme} cover={event.cover} />
      <CardHeader>
        <CardTitle className="truncate font-semibold">
          <h3 className="truncate">
            <Link
              href={`/events/${event.id}`}
              className="focus-visible:ring-ring rounded-sm after:absolute after:inset-0 focus-visible:ring-2 focus-visible:outline-none"
            >
              {event.name}
            </Link>
          </h3>
        </CardTitle>
        <CardDescription className="truncate">{event.summary || kind}</CardDescription>
        <CardAction>
          <EventBadge state={event.state} />
        </CardAction>
      </CardHeader>
      <CardContent className="grid flex-1 content-end gap-2">
        {turnout !== null ? (
          // Above the card's own link, so the chart can be read on hover.
          <div className="relative z-10">
            <Ring label="listed voters have voted" value={event.ballots} max={event.voters} size={52} />
          </div>
        ) : (
          <>
            <p className="tabular-nums">{progress}</p>
            {!editable && activity && activity.length > 1 && (
              <div className="relative z-10">
                <Sparkline
                  label={`Ballots per day in ${event.name}`}
                  unit=" ballots"
                  data={activity.map((d) => ({ label: dayLabel(d.day), value: d.ballots }))}
                />
              </div>
            )}
          </>
        )}
      </CardContent>
      <CardFooter className="justify-between gap-3 py-3">
        <span className="text-muted-foreground min-w-0 truncate" suppressHydrationWarning>
          {deadlineLine(event)}
        </span>
        {/* Above the card's own link, so it can be pressed. */}
        <Link
          href={next.href}
          className="text-primary focus-visible:ring-ring relative z-10 shrink-0 rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          {next.label}
          <span className="sr-only"> of {event.name}</span>
        </Link>
      </CardFooter>
    </Card>
  );
}
