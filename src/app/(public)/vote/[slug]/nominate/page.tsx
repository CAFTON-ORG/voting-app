import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleSlash, LogIn, ShieldX, type LucideIcon } from "lucide-react";

import { Cover } from "@/components/shared/cover";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NominationForm } from "@/features/nominations/components/nomination-form";
import { NominationBadge } from "@/features/nominations/components/nomination-status";
import { getNominationEvent, listOwnNominations } from "@/features/nominations/repository/nominations";
import { nominationStanding } from "@/features/nominations/rules/nomination";
import { PublicShell } from "@/features/public-voting/components/public-shell";
import { getPublicEvent, getVoterStanding } from "@/features/public-voting/repository/public";
import { signOutAction } from "@/features/session/actions/session";
import { getCurrentUser } from "@/lib/auth/dal";
import { formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nominations", robots: { index: false } };

export default async function NominatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getNominationEvent(slug);
  if (!event) {
    // Past nominating: an event that has moved on has its own page now.
    const published = await getPublicEvent(slug);
    if (published) redirect(`/vote/${published.slug}`);
    notFound();
  }

  const open = nominationStanding(event) === "open";
  const user = open ? await getCurrentUser() : null;
  const eligible = user ? (await getVoterStanding(event, user)).eligible : false;
  const own = user ? await listOwnNominations(event.organizationId, event.id, user.id) : [];
  const next = `/vote/${event.slug}/nominate`;

  const notice = (icon: LucideIcon, title: string, description: string, action?: ReactNode) => (
    <Card>
      <EmptyState icon={icon} title={title} description={description} action={action} />
    </Card>
  );

  let body: ReactNode;
  if (!open) body = notice(CircleSlash, "Nominations are closed", "The organizer is preparing the ballot.");
  else if (event.questions.length === 0)
    body = notice(CircleSlash, "Nothing to nominate for yet", "The positions have not been added. Check back soon.");
  else if (!user)
    body = notice(
      LogIn,
      "Sign in to nominate",
      event.access === "domain"
        ? `Use your ${event.allowedDomains.map((d) => `@${d}`).join(" or ")} Google account.`
        : "Use your Google account, so the organizer knows who put each name forward.",
      <Button
        size="lg"
        render={<Link href={`/sign-in?${new URLSearchParams({ next }).toString()}`}>Continue to sign in</Link>}
      />,
    );
  else if (!eligible)
    body = notice(
      ShieldX,
      "This account cannot nominate here",
      `Only people who can vote may nominate, and ${user.email} is not one of them. If that is wrong, contact the organizer.`,
      <form action={signOutAction}>
        <input type="hidden" name="next" value={next} />
        <Button variant="outline" type="submit">
          Sign out and use another account
        </Button>
      </form>,
    );
  else
    body = (
      <Card>
        <CardHeader>
          <CardTitle>Put a name forward</CardTitle>
          <CardDescription>
            Filing as {user.email}. The organizer decides who goes on the ballot, and can see who filed each name.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NominationForm slug={event.slug} questions={event.questions} />
        </CardContent>
      </Card>
    );

  return (
    <PublicShell organization={event.organization} theme={event.theme}>
      <Cover theme={event.theme} photo={event.cover}>
        <div className={cn("mx-auto max-w-3xl px-4 py-8 sm:px-6", event.cover && "pt-24 sm:pt-32")}>
          <p className="text-sm font-medium opacity-85">Nominations</p>
          <h1 className="text-3xl text-balance sm:text-4xl">{event.name}</h1>
          {open && event.nominationsCloseAt && (
            <p className="mt-2 opacity-90">
              Open until {formatMoment(event.nominationsCloseAt, event.organization.timeZone)}
            </p>
          )}
        </div>
      </Cover>
      <div className="mx-auto grid max-w-3xl gap-6 px-4 py-6 sm:px-6">
        {body}
        {own.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Your nominations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {own.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="grid min-w-0">
                      <span className="font-medium">{row.name}</span>
                      <span className="text-muted-foreground text-sm">For {row.question}</span>
                    </span>
                    <NominationBadge status={row.status} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </PublicShell>
  );
}
