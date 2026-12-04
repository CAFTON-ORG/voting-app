import Link from "next/link";
import { CalendarCheck, CalendarClock, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

import { Countdown } from "@/components/shared/countdown";
import { Cover } from "@/components/shared/cover";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { themeStyle } from "@/config/themes";
import { ACCESS_INFO, instruction } from "@/features/events/rules/methods";
import type { PageSettings } from "@/features/events/rules/page";
import { EventBadge } from "@/features/events/components/event-badge";
import { missedOpening } from "@/features/events/rules/state";
import type { AccessMode, ContestView, EventState } from "@/features/events/types/core";
import { ChoiceCardFace, ChoicePhoto, ChoiceProfile } from "@/features/public-voting/components/choice-card";
import { TurnoutRadial } from "@/features/public-voting/components/turnout-radial";
import { hasProfile } from "@/features/public-voting/rules/profile";
import { publicMediaUrl } from "@/lib/storage";
import { formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

export interface ShowcaseEvent {
  slug: string;
  name: string;
  summary: string;
  description: string;
  state: EventState;
  opensAt: Date | null;
  closesAt: Date | null;
  access: AccessMode;
  turnout: number | null;
  /**
   * How many voters are on the list, for turnout as a share of it (list and code events). Optional: the public event
   * does not load it yet, and without it the turnout ring shows the ballots with the voting time passed.
   */
  electorate?: number | null;
  resultsPublished: boolean;
  page: PageSettings;
  contests: ContestView[];
  organization: { name: string; timeZone: string };
}

const STEPS = [
  { title: "Check you can vote", text: "Sign in or enter your code. One ballot each." },
  { title: "Make your choices", text: "Review them before you submit." },
  { title: "Keep your receipt", text: "Use it to check your ballot was recorded." },
];

/** What the action panel says when there is no button to press. */
const WAITING: Partial<Record<EventState, string>> = {
  scheduled: "Voting has not opened yet.",
  paused: "Voting is paused. Please check back soon.",
  closed: "Voting has closed. The organizer is checking the count.",
  finalized: "Voting has closed.",
};

/**
 * The public face of one event: a band in the organization's color with the headline, beside it the one thing a voter
 * came to do, then how voting works and the choices. The editor's preview draws this same component, so it sizes by
 * its container.
 */
export function EventShowcase({
  event,
  preview = false,
  footer,
}: {
  event: ShowcaseEvent;
  preview?: boolean;
  footer?: ReactNode;
}) {
  const { page, organization } = event;
  const moment = (date: Date) => formatMoment(date, organization.timeZone);
  const facts = [
    event.state === "scheduled" && event.opensAt
      ? { label: "Opens", value: moment(event.opensAt), icon: CalendarClock }
      : null,
    event.closesAt
      ? {
          label: event.state === "closed" || event.state === "finalized" ? "Closed" : "Closes",
          value: moment(event.closesAt),
          icon: CalendarCheck,
        }
      : null,
    { label: "Who can vote", value: ACCESS_INFO[event.access].label, icon: UsersRound },
  ].filter((fact) => fact !== null);
  const clock =
    event.state === "scheduled" && event.opensAt
      ? { at: event.opensAt, label: "Voting opens in" }
      : event.state === "open" && event.closesAt
        ? { at: event.closesAt, label: "Voting closes in" }
        : null;
  // Past its time and still waiting: say so, rather than promising a date that has gone.
  const waiting = missedOpening(event) ? "Voting has been delayed. Please check back soon." : WAITING[event.state];
  const action =
    event.state === "open"
      ? { href: `/vote/${event.slug}/ballot`, label: page.button || "Vote now" }
      : event.resultsPublished
        ? { href: `/vote/${event.slug}/results`, label: "See the results" }
        : null;
  const button = "h-14 w-full text-base font-semibold";

  return (
    <div style={themeStyle(page.theme)} className="@container">
      {page.notice && (
        <p className="bg-foreground text-background px-5 py-2.5 text-center text-sm font-medium">{page.notice}</p>
      )}
      <Cover theme={page.theme} photo={page.cover}>
        <div
          className={cn(
            "mx-auto grid max-w-5xl items-center gap-8 px-5 py-10 @2xl:px-8 @3xl:grid-cols-[minmax(0,1fr)_21rem] @3xl:py-16",
            // Over a photo the words sit low, where the darkening is, and the banner is tall enough to show it.
            page.cover && "min-h-[22rem] items-end pt-28 @3xl:min-h-[30rem] @3xl:pt-40",
          )}
        >
          <div className="grid gap-4">
            <p className="text-sm font-semibold opacity-85">{organization.name}</p>
            <h1 className="text-4xl leading-[1.1] text-balance @3xl:text-6xl">{page.headline || event.name}</h1>
            {event.summary && <p className="max-w-xl text-lg text-pretty opacity-90">{event.summary}</p>}
          </div>

          <div className="bg-card text-card-foreground grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 rounded-2xl p-5 shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_20px_48px_-20px_oklch(0_0_0/0.45)] sm:p-6 dark:ring-1 dark:ring-white/12">
            <div className="flex items-center justify-between gap-3">
              <EventBadge state={event.state} />
              <span className="text-muted-foreground truncate text-xs font-medium">{organization.name}</span>
            </div>
            {event.turnout !== null && (
              <div className="border-y py-4">
                <TurnoutRadial
                  ended={event.state === "closed" || event.state === "finalized"}
                  ballots={event.turnout}
                  electorate={event.access === "list" || event.access === "code" ? (event.electorate ?? null) : null}
                  opensAt={event.opensAt && event.state !== "scheduled" ? event.opensAt.toISOString() : null}
                  closesAt={event.closesAt ? event.closesAt.toISOString() : null}
                />
              </div>
            )}
            {clock && <Countdown target={clock.at.toISOString()} label={clock.label} variant="tiles" />}
            {action ? (
              preview ? (
                <Button size="lg" className={button}>
                  {action.label}
                </Button>
              ) : (
                <Button size="lg" className={button} render={<Link href={action.href}>{action.label}</Link>} />
              )
            ) : (
              waiting && !clock && <p className="font-medium text-pretty">{waiting}</p>
            )}
            <dl className="grid divide-y border-t text-sm">
              {facts.map(({ label, value, icon: Icon }) => (
                <div key={label} className="flex items-start gap-3 py-3 last:pb-0">
                  <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <dt className="text-muted-foreground shrink-0">{label}</dt>
                  <dd className="ml-auto text-right font-medium text-pretty">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Cover>

      <div className="mx-auto grid max-w-5xl gap-12 px-5 py-10 @2xl:px-8">
        {(event.state === "open" || event.state === "scheduled") && (
          <ol className="grid gap-x-8 border-y @2xl:grid-cols-3" aria-label="How voting works">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex gap-4 border-b py-5 last:border-b-0 @2xl:border-b-0">
                <span
                  className="bg-muted text-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <span className="grid content-start gap-0.5">
                  <span className="font-semibold">{title}</span>
                  <span className="text-muted-foreground text-sm">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {event.description && (
          <section className="grid gap-2">
            <h2 className="font-display text-2xl font-semibold">About this vote</h2>
            <p className="text-muted-foreground max-w-3xl whitespace-pre-wrap">{event.description}</p>
          </section>
        )}
        {page.showChoices &&
          event.contests.map((contest) => {
            // Yes and No need no introduction.
            if (contest.method === "yes_no")
              return (
                <section key={contest.id} className="bg-card grid gap-1 rounded-xl border p-5">
                  <h2 className="font-display text-2xl font-semibold">{contest.title}</h2>
                  <p className="text-muted-foreground">{contest.description || instruction(contest)}</p>
                </section>
              );
            const cards = page.choiceLayout === "cards";
            const short = !contest.options.some((option) => option.imagePath);
            return (
              <section key={contest.id} className="grid gap-4">
                <div className="border-border border-b pb-2">
                  <h2 className="font-display text-2xl font-semibold">{contest.title}</h2>
                  <p className="text-muted-foreground">{contest.description || instruction(contest)}</p>
                </div>
                {contest.options.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{page.optionWord || "Choices"} will be announced.</p>
                ) : (
                  <ul
                    className={
                      cards ? "grid grid-cols-2 gap-4 @2xl:grid-cols-3 @4xl:grid-cols-4" : "grid gap-3 @2xl:grid-cols-2"
                    }
                  >
                    {contest.options.map((option) =>
                      cards ? (
                        <li key={option.id} className="bg-card shadow-card flex flex-col overflow-hidden rounded-xl">
                          <ChoiceCardFace option={option} short={short} />
                          {hasProfile(option) && (
                            <ChoiceProfile option={option} className="h-11 w-full rounded-none border-t" />
                          )}
                        </li>
                      ) : (
                        <li key={option.id} className="bg-card flex items-start gap-3 rounded-xl border p-3">
                          {short ? (
                            <UserAvatar name={option.name} src={publicMediaUrl(option.imagePath)} size="lg" />
                          ) : (
                            <ChoicePhoto option={option} className="w-16 shrink-0 rounded-lg text-xs" />
                          )}
                          <div className="grid min-w-0 flex-1 gap-1 py-0.5">
                            <p className="text-muted-foreground text-xs font-semibold tabular-nums">
                              No. {option.number}
                            </p>
                            <p className="font-semibold">{option.name}</p>
                            {option.subtitle && <p className="text-muted-foreground text-sm">{option.subtitle}</p>}
                            {option.description && (
                              <details className="text-sm">
                                <summary className="text-primary cursor-pointer font-medium">
                                  About <span className="sr-only">{option.name}</span>
                                </summary>
                                <p className="text-muted-foreground mt-2 whitespace-pre-wrap">{option.description}</p>
                              </details>
                            )}
                          </div>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </section>
            );
          })}
        {footer}
      </div>
    </div>
  );
}
