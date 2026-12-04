import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { CheckCircle2, Circle, Inbox, ListChecks, Timer, UsersRound } from "lucide-react";

import { CopyLink } from "@/components/shared/copy-link";
import { DefinitionList } from "@/components/shared/definition-list";
import { StatStrip } from "@/components/shared/stat-strip";
import { Sparkline } from "@/components/shared/sparkline";
import { Ring } from "@/components/shared/stat-visuals";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventHero } from "@/features/events/components/event-hero";
import { getBallotTimeline } from "@/features/events/repository/events";
import { getResults } from "@/features/results/repository/results";
import { ScheduleForm } from "@/features/events/components/event-forms";
import { OpeningNotes } from "@/features/events/components/opening-notes";
import { ACCESS_INFO, RESULTS_INFO } from "@/features/events/rules/methods";
import { openingNotes, readiness, voterFacts } from "@/features/events/rules/readiness";
import { hasEnded, isEditable, isLive } from "@/features/events/rules/state";
import { PLANS, planOf } from "@/features/plans/rules/plans";
import { can } from "@/features/tenancy/rules/permissions";
import { formatNumber } from "@/lib/format";
import { publicEventUrl } from "@/lib/public-url";
import { dateToZonedInput, formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

import { loadEvent } from "./load";

export const metadata: Metadata = { title: "Event" };

/** "3 h 56 min", "2 days 4 h": how long something ran, in the largest units that fit. */
function duration(from: Date, to: Date) {
  const minutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) return `${days} day${days === 1 ? "" : "s"}${hours ? ` ${hours} h` : ""}`;
  if (hours > 0) return `${hours} h${rest ? ` ${rest} min` : ""}`;
  return `${rest} min`;
}

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { access, event } = await loadEvent(params);
  const zone = access.organization.timeZone;
  const check = readiness({ ...event, ...voterFacts(event) });
  const notes = openingNotes({
    ...event,
    ...voterFacts(event),
    voterLimit: PLANS[planOf(access.organization.plan)].limits.votersPerEvent,
  });
  const listed = event.access === "list" || event.access === "code";
  const turnout = listed && event.voterCount > 0 ? Math.round((event.ballots / event.voterCount) * 100) : null;
  const moment = (date: Date | null) => (date ? formatMoment(date, zone) : "Not set");
  const canSchedule = can(access.role, "events:run") && (isEditable(event.state) || isLive(event.state));

  const timeline = event.ballots > 0 ? await getBallotTimeline(access, event.id, zone) : undefined;
  // Once voting has ended, the first question's split for the banner: only for those who may see results.
  const results =
    hasEnded(event.state) && event.ballots > 0 && can(access.role, "results:read")
      ? await getResults(access, event.id)
      : null;
  const firstQuestion = results?.contests.find((c) => c.method !== "score");
  const split = firstQuestion
    ? {
        title: firstQuestion.title,
        options: [...firstQuestion.result.options]
          .sort((a, b) => b.votes - a.votes)
          .map((o) => ({ name: o.name, votes: o.votes })),
      }
    : undefined;
  // How long voting ran, once it has ended.
  const ranFor =
    hasEnded(event.state) && event.opensAt && event.closesAt ? duration(event.opensAt, event.closesAt) : null;
  const url = publicEventUrl(event.slug);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 480 });

  const glance = (
    <Card>
      <CardHeader>
        <CardTitle>At a glance</CardTitle>
      </CardHeader>
      <CardContent>
        <DefinitionList
          columns={canSchedule ? 2 : 1}
          items={[
            { label: "Opens", value: moment(event.opensAt) },
            { label: "Closes", value: moment(event.closesAt) },
            {
              label: "Who may vote",
              value:
                event.access === "domain" ? (
                  <span className="flex flex-wrap gap-1.5">
                    {event.allowedDomains.map((d) => (
                      <span
                        key={d}
                        className="bg-muted inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium"
                      >
                        @{d}
                      </span>
                    ))}
                  </span>
                ) : (
                  ACCESS_INFO[event.access].label
                ),
            },
            { label: "Results", value: RESULTS_INFO[event.resultsVisibility].label },
            { label: "Quorum", value: event.quorum ? `${event.quorum} ballots` : "None" },
            { label: "Ballots sealed", value: event.sealedAt ? moment(event.sealedAt) : "After voting closes" },
          ]}
        />
      </CardContent>
    </Card>
  );

  return (
    <div className="grid gap-6">
      <EventHero
        state={event.state}
        opensAt={event.opensAt}
        closesAt={event.closesAt}
        timeZone={zone}
        ballots={event.ballots}
        timeline={timeline}
        dates={{ createdAt: event.createdAt, finalizedAt: event.finalizedAt }}
        split={split}
        action={
          hasEnded(event.state) &&
          can(access.role, "results:read") && (
            <Button className="shrink-0" render={<Link href={`/events/${event.id}/results`}>See the results</Link>} />
          )
        }
      />
      <StatStrip
        label="This event in figures"
        items={[
          {
            label: "Ballots cast",
            icon: Inbox,
            value: formatNumber(event.ballots),
            hint: turnout === null ? ACCESS_INFO[event.access].label : `${turnout}% of the voter list`,
            visual:
              turnout !== null ? (
                <Ring label="listed voters have voted" value={event.ballots} max={event.voterCount} />
              ) : timeline && timeline.points.length > 1 ? (
                <Sparkline
                  label={`Ballots per ${timeline.unit}`}
                  unit=" ballots"
                  data={timeline.points.map((point) => ({ label: point.at.replace("T", " "), value: point.ballots }))}
                />
              ) : undefined,
          },
          {
            label: "Questions",
            icon: ListChecks,
            value: String(event.contests.length),
            hint: `${event.contests.reduce((n, c) => n + c.options.filter((o) => !o.withdrawn).length, 0)} choices`,
            href: `/events/${event.id}/builder`,
          },
          ...(ranFor
            ? [
                {
                  label: "Voting time",
                  icon: Timer,
                  value: ranFor,
                  hint: timeline?.peak
                    ? `Busiest ${timeline.unit}: ${timeline.peak.ballots} ballots`
                    : "From opening to closing",
                },
              ]
            : []),
          ...(listed
            ? [
                {
                  label: "Voters listed",
                  icon: UsersRound,
                  value: formatNumber(event.voterCount),
                  href: can(access.role, "voters:read") ? `/events/${event.id}/voters` : undefined,
                },
              ]
            : []),
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="grid gap-6 xl:col-span-2">
          {isEditable(event.state) && (
            <Card>
              <CardHeader>
                <CardTitle>Before voting opens</CardTitle>
                <CardDescription>
                  {check.ready ? "This event is ready to open." : "Finish these, then open voting."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="-mx-2 grid gap-0.5">
                  {check.items.map((item) => (
                    <li
                      key={item.key}
                      className="hover:bg-muted/50 flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm"
                    >
                      <span className={cn("flex items-center gap-2.5", item.done && "text-muted-foreground")}>
                        {item.done ? (
                          <CheckCircle2 className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Circle className="text-muted-foreground size-4" aria-hidden="true" />
                        )}
                        {item.label}
                        <span className="sr-only">{item.done ? "(done)" : "(to do)"}</span>
                      </span>
                      {!item.done && item.key !== "window" && (
                        <Button
                          size="sm"
                          variant="outline"
                          render={<Link href={`/events/${event.id}/${item.tab}`}>Do this</Link>}
                        />
                      )}
                    </li>
                  ))}
                </ol>
                <OpeningNotes notes={notes} className="mt-4 border-t pt-4" />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Share this vote</CardTitle>
              <CardDescription>
                {event.state === "draft"
                  ? "The page becomes public when the event is scheduled or opened."
                  : "Send this address to your voters."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* A data address, drawn here: nothing about the event is sent to another service. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR code for ${event.name}`} className="size-36 shrink-0 rounded-xl border bg-white" />
              <div className="grid min-w-0 flex-1 gap-3">
                <CopyLink url={url} label="Open page" />
                <a
                  href={qr}
                  download={`${event.slug}-qr.png`}
                  className="text-primary w-fit text-sm font-medium underline underline-offset-4"
                >
                  Download the QR code
                </a>
              </div>
            </CardContent>
          </Card>

          {canSchedule && glance}
        </div>

        {canSchedule ? (
          <Card>
            <CardHeader>
              <CardTitle>Schedule</CardTitle>
              <CardDescription>
                {isLive(event.state)
                  ? "Voting closes by itself at this time."
                  : "Voting opens and closes by itself at these times."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScheduleForm
                key={`${event.state}-${event.closesAt?.getTime()}`}
                eventId={event.id}
                opensAt={dateToZonedInput(event.opensAt, zone)}
                closesAt={dateToZonedInput(event.closesAt, zone)}
                live={isLive(event.state)}
                timeZone={zone}
              />
            </CardContent>
          </Card>
        ) : (
          glance
        )}
      </div>
    </div>
  );
}
