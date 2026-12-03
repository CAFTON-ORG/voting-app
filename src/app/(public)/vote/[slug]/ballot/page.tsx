import type { ReactNode } from "react";
import type { Metadata } from "next";
import { after } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, CircleSlash, Clock, LogIn, PauseCircle, ShieldX, type LucideIcon } from "lucide-react";

import { Cover } from "@/components/shared/cover";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BallotForm } from "@/features/public-voting/components/ballot-form";
import { PublicShell } from "@/features/public-voting/components/public-shell";
import { countFunnelStep, getPublicEvent, getVoterStanding } from "@/features/public-voting/repository/public";
import { missedOpening } from "@/features/events/rules/state";
import { signOutAction } from "@/features/session/actions/session";
import { getCurrentUser } from "@/lib/auth/dal";
import { formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ballot", robots: { index: false } };

export default async function BallotPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();
  // For the platform's journey funnel: one more opening today, never who.
  after(() => countFunnelStep(event.id, "ballot"));
  const back = <Button variant="outline" render={<Link href={`/vote/${event.slug}`}>Back to the event</Link>} />;
  const notice = (icon: LucideIcon, title: string, description: string, action = back) => (
    <Card>
      <EmptyState icon={icon} title={title} description={description} action={action} />
    </Card>
  );
  const moment = (date: Date) => formatMoment(date, event.organization.timeZone);

  // Either `blocked` says why no ballot can be cast, or `voterLine` introduces one.
  let blocked: ReactNode = null;
  let voterLine: string | undefined;
  if (missedOpening(event))
    blocked = notice(Clock, "Voting has been delayed", "It has not opened yet. Please check back soon.");
  else if (event.state === "scheduled")
    blocked = notice(
      Clock,
      "Voting has not opened yet",
      event.opensAt ? `It opens ${moment(event.opensAt)}.` : "Check back soon.",
    );
  else if (event.state === "paused") blocked = notice(PauseCircle, "Voting is paused", "Please check back shortly.");
  else if (event.state !== "open")
    blocked = notice(
      CircleSlash,
      "Voting has ended",
      event.closesAt ? `It closed ${moment(event.closesAt)}.` : "Thank you to everyone who took part.",
    );
  else if (event.access !== "code") {
    const user = await getCurrentUser();
    if (!user) {
      const next = `/vote/${event.slug}/ballot`;
      blocked = notice(
        LogIn,
        "Sign in to vote",
        event.access === "domain"
          ? `Use your ${event.allowedDomains.map((d) => `@${d}`).join(" or ")} Google account.`
          : "Use your Google account. Your account is used once, to make sure each person votes once.",
        <Button
          size="lg"
          render={<Link href={`/sign-in?${new URLSearchParams({ next }).toString()}`}>Continue to sign in</Link>}
        />,
      );
    } else {
      voterLine = `Voting as ${user.email}`;
      const standing = await getVoterStanding(event, user);
      if (standing.voted)
        blocked = notice(
          CircleCheck,
          "You have already voted",
          "A ballot from this account is recorded for this event. Thank you.",
        );
      else if (standing.eligible && event.full)
        blocked = notice(
          CircleSlash,
          "This vote cannot accept more ballots",
          "It has reached its limit. Please tell the organizer.",
        );
      else if (!standing.eligible)
        blocked = notice(
          ShieldX,
          "This account cannot vote here",
          `${user.email} is not eligible for this event. If that is wrong, contact the organizer.`,
          <form action={signOutAction}>
            <input type="hidden" name="next" value={`/vote/${event.slug}/ballot`} />
            <Button variant="outline" type="submit">
              Sign out and use another account
            </Button>
          </form>,
        );
    }
  }

  return (
    <PublicShell organization={event.organization} theme={event.page.theme}>
      <Cover theme={event.page.theme} photo={event.page.cover}>
        <div className={cn("mx-auto max-w-3xl px-4 py-8 sm:px-6", event.page.cover && "pt-24 sm:pt-32")}>
          <p className="text-sm font-medium opacity-85">Ballot</p>
          <h1 className="text-3xl text-balance sm:text-4xl">{event.name}</h1>
        </div>
      </Cover>
      <div className="mx-auto grid max-w-3xl gap-6 px-4 py-6 sm:px-6">
        <BallotForm
          slug={event.slug}
          eventName={event.name}
          contests={event.contests}
          needsCode={event.access === "code"}
          voterLine={voterLine}
          blocked={blocked}
          layout={event.page.choiceLayout}
        />
      </div>
    </PublicShell>
  );
}
