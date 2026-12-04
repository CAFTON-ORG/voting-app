import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, ExternalLink, Globe, History, Plus, Vote } from "lucide-react";

import { OverviewHero } from "@/components/layout/overview-hero";
import { EmptyState } from "@/components/shared/empty-state";
import { IconTile } from "@/components/shared/icon-tile";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardCharts } from "@/features/events/components/dashboard-charts";
import { EventCard } from "@/features/events/components/event-card";
import { TemplateThumb } from "@/features/events/components/template-thumb";
import { getDashboard, listBallotActivity } from "@/features/events/repository/events";
import { getVoterInsights } from "@/features/voters/repository/voters";
import { TEMPLATES } from "@/features/events/rules/templates";
import { listRecentActivity } from "@/features/tenancy/repository/audit";
import { getLogoState } from "@/features/tenancy/repository/organizations";
import { describeAudit } from "@/features/tenancy/rules/audit-labels";
import { can } from "@/features/tenancy/rules/permissions";
import { requireTenant } from "@/lib/auth/dal";
import { formatRelative } from "@/lib/format";
import { siteConfig } from "@/config/site";
import { publicSiteUrl } from "@/lib/public-url";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage() {
  const access = await requireTenant();
  const { organization } = access;
  const canSeeActivity = can(access.role, "audit:read");
  const canCreate = can(access.role, "events:write");

  const [dashboard, activity, logo, insights] = await Promise.all([
    getDashboard(access, organization.timeZone),
    canSeeActivity ? listRecentActivity(access, 6) : Promise.resolve([]),
    getLogoState(access),
    can(access.role, "voters:read") ? getVoterInsights(access, organization.timeZone) : Promise.resolve(null),
  ]);
  const { live, upcoming, ended, total, stats, daily, previousBallots, byState } = dashboard;
  const nextOpen = upcoming.find((e) => e.state === "scheduled" && e.opensAt);
  const everOpened = live.length > 0 || ended.length > 0;
  const steps = canCreate
    ? [
        { label: "Create your first event", done: total > 0, href: "/events/new" },
        { label: "Add your logo", done: Boolean(logo.path), href: "/settings" },
        { label: "Set up your public website", done: Boolean(logo.path) && everOpened, href: "/website" },
        { label: "Open voting on an event", done: everOpened, href: "/events" },
      ]
    : [];
  const remaining = steps.filter((step) => !step.done);
  const shown = [...live, ...upcoming, ...ended].slice(0, 4);
  const ballotActivity = await listBallotActivity(
    access,
    shown.filter((e) => e.ballots > 0).map((e) => e.id),
    organization.timeZone,
  );

  return (
    <>
      <OverviewHero
        name={organization.name}
        siteUrl={publicSiteUrl(organization.slug)}
        stats={stats}
        daily={daily}
        previousBallots={previousBallots}
        byState={byState}
        nextOpening={
          nextOpen?.opensAt
            ? `Next opens ${new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: organization.timeZone }).format(nextOpen.opensAt)}`
            : undefined
        }
        action={
          canCreate ? (
            <Button
              render={
                <Link href="/events/new">
                  <Plus aria-hidden="true" /> New event
                </Link>
              }
            />
          ) : undefined
        }
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
          {remaining.length > 0 && !everOpened && (
            <Card>
              <CardHeader>
                <CardTitle>Get ready for your first vote</CardTitle>
                <CardDescription>
                  {steps.length - remaining.length} of {steps.length} done.
                </CardDescription>
                <div
                  role="progressbar"
                  aria-label="Set-up progress"
                  aria-valuemin={0}
                  aria-valuemax={steps.length}
                  aria-valuenow={steps.length - remaining.length}
                  className="bg-muted mt-2 h-1.5 overflow-hidden rounded-sm"
                >
                  <div
                    className="bg-primary h-full transition-all"
                    style={{ width: `${((steps.length - remaining.length) / steps.length) * 100}%` }}
                  />
                </div>
              </CardHeader>
              <CardContent>
                <ol className="-mx-2 grid gap-0.5">
                  {steps.map((step) => (
                    <li
                      key={step.label}
                      className="hover:bg-muted/50 flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm"
                    >
                      <span className={cn("flex items-center gap-2.5", step.done && "text-muted-foreground")}>
                        {step.done ? (
                          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Circle className="text-muted-foreground size-4" aria-hidden="true" />
                        )}
                        <span className={cn(step.done && "line-through")}>{step.label}</span>
                        <span className="sr-only">{step.done ? "(done)" : "(to do)"}</span>
                      </span>
                      {!step.done && (
                        <Button size="sm" variant="outline" render={<Link href={step.href}>Do this</Link>} />
                      )}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}

          <section aria-labelledby="your-events" className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="your-events" className="text-lg font-semibold">
                  Your events
                </h2>
                <p className="text-muted-foreground text-sm">What is open now, then what comes next.</p>
              </div>
              {total > 0 && <Button size="sm" variant="ghost" render={<Link href="/events">View all</Link>} />}
            </div>
            {shown.length === 0 ? (
              <Card>
                <EmptyState
                  compact
                  icon={Vote}
                  title="No events yet"
                  description="Pick a starting point below to make your first one."
                />
              </Card>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {shown.map((event) => (
                  <li key={event.id} className="grid">
                    <EventCard event={event} activity={ballotActivity[event.id]} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canCreate && (
            <Card>
              <CardHeader>
                <CardTitle>Start something new</CardTitle>
                <CardDescription>Each starting point comes with its questions ready.</CardDescription>
              </CardHeader>
              <CardContent>
                {/* A phone swipes through them in one row instead of scrolling past four rows of cards. */}
                <ul className="-mx-(--card-spacing) flex snap-x snap-mandatory scroll-px-(--card-spacing) [scrollbar-width:none] gap-3 overflow-x-auto px-(--card-spacing) pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-4 [&::-webkit-scrollbar]:hidden">
                  {TEMPLATES.filter((t) => t.id !== "blank").map((template) => (
                    <li key={template.id} className="grid w-40 shrink-0 snap-start sm:w-auto">
                      <Link
                        href={`/events/new?start=${template.id}`}
                        className="group bg-card shadow-card focus-visible:ring-ring flex flex-col overflow-hidden rounded-xl transition-shadow hover:shadow-[0_0_0_1px_var(--border),0_8px_24px_-12px_oklch(0_0_0/0.18)] focus-visible:ring-2 focus-visible:outline-none"
                      >
                        <TemplateThumb template={template} />
                        <span className="flex flex-1 items-center justify-between gap-2 p-3 text-sm font-medium">
                          {template.label}
                          <ChevronRight
                            className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <DashboardCharts
            daily={daily}
            previousDaily={dashboard.previousDaily}
            events={[...live, ...ended]
              .filter((e) => e.ballots > 0)
              .sort((x, y) => y.ballots - x.ballots)
              .map((e) => ({ name: e.name, ballots: e.ballots }))}
            domains={insights ? insights.byDomain : null}
          />

          <Card>
            <CardHeader>
              <CardTitle>Your public website</CardTitle>
              <CardDescription>Share this link. Every vote that is not a draft is listed on it.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="bg-muted rounded-md px-3 py-2 font-mono text-sm break-all">
                {new URL(siteConfig.url).host}
                {publicSiteUrl(organization.slug)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  render={
                    <Link href={publicSiteUrl(organization.slug)} target="_blank">
                      Open website <ExternalLink aria-hidden="true" />
                    </Link>
                  }
                />
                {can(access.role, "site:write") && (
                  <Button size="sm" variant="outline" render={<Link href="/website">Customize</Link>} />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>The latest changes to your organization.</CardDescription>
            {canSeeActivity && activity.length > 0 && (
              <CardAction>
                <Button size="sm" variant="ghost" render={<Link href="/activity">View all</Link>} />
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {!canSeeActivity ? (
              <p className="text-muted-foreground text-sm">Activity is visible to owners, managers and auditors.</p>
            ) : activity.length === 0 ? (
              <EmptyState
                compact
                icon={History}
                title="Nothing yet"
                description="Changes to your organization show up here."
              />
            ) : (
              <ul className="-mx-2 grid gap-0.5">
                {activity.map((entry) => (
                  <li key={entry.id} className="hover:bg-muted/50 flex items-center gap-3 rounded-lg px-2 py-2 text-sm">
                    {entry.actorName ? (
                      <UserAvatar
                        name={entry.actorName}
                        email={entry.actorEmail ?? undefined}
                        src={entry.actorAvatarUrl}
                      />
                    ) : (
                      <IconTile icon={Globe} />
                    )}
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-medium">{describeAudit(entry.action)}</span>
                      <span className="text-muted-foreground truncate text-xs">
                        {entry.actorName ?? "The system"} · {formatRelative(entry.createdAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
