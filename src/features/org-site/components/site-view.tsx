import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Globe,
  Hourglass,
  ListChecks,
  LogIn,
  Mail,
  Phone,
  Plus,
  ReceiptText,
  Vote,
  type LucideIcon,
} from "lucide-react";

import { Cover } from "@/components/shared/cover";
import { EmptyState } from "@/components/shared/empty-state";
import { EventThumb } from "@/components/shared/event-thumb";
import { FacebookIcon, InstagramIcon } from "@/components/shared/social-icons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { themeStyle } from "@/config/themes";
import type { StatusTone } from "@/components/shared/status-badge";
import { STATE_DISPLAY } from "@/features/events/rules/state";
import type { EventState } from "@/features/events/types/core";
import { publicEventPath } from "@/lib/public-url";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatMoment } from "@/lib/time-zone";

import { BUTTON_RADIUS, visibleSections, type SiteSettings } from "../rules/site";

export interface SiteData {
  name: string;
  logoUrl: string | null;
  timeZone: string;
  /** When the events were read (ms), to say how long is left. */
  readAt: number;
  site: SiteSettings;
  events: {
    slug: string;
    name: string;
    summary: string;
    state: EventState;
    opensAt: Date | null;
    closesAt: Date | null;
    /** For a draft listed because it is taking nominations: when they close, if a time was set. */
    nominationsCloseAt?: Date | null;
    /** The event's own color and cover photo, for its picture. */
    theme?: string;
    cover?: string;
    /**
     * Ballots cast, only where the organizer shows turnout (a total, never a choice's count). Optional: the public site
     * does not load it yet; the row shows it once it does.
     */
    ballots?: number | null;
    /** Final results anyone may open; otherwise the row only offers the event page. */
    resultsPublic?: boolean;
  }[];
}

/** The status dot's color on the light pill over a picture, matching the status tones. */
const DOT: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  info: "bg-sky-500",
  accent: "bg-violet-500",
  final: "bg-neutral-900",
  danger: "bg-red-500",
  neutral: "bg-neutral-400",
};

/** "22 days left", "5 hours left", or nothing once the moment has passed. Days and hours only, so it holds still. */
function timeLeft(date: Date, now: number, opening: boolean) {
  const ms = date.getTime() - now;
  if (ms <= 0) return null;
  const hours = Math.floor(ms / 3_600_000);
  const amount =
    hours >= 48
      ? `${Math.floor(hours / 24)} days`
      : hours >= 1
        ? `${hours} hour${hours === 1 ? "" : "s"}`
        : "under an hour";
  return opening ? `Opens in ${amount}` : `${amount} left`;
}

/**
 * Votes as rows: the picture with the status on it, then what it is, when, how long is left, and one clear button.
 * The whole row is the link, so a voter can tap anywhere on it.
 */
function EventList({ data, events, radius }: { data: SiteData; events: SiteData["events"]; radius: string }) {
  return (
    <ul className="grid gap-4">
      {events.map((event) => {
        // The only drafts ever listed are those taking nominations.
        const nominating = event.state === "draft";
        const date = nominating
          ? event.nominationsCloseAt
          : event.state === "scheduled"
            ? event.opensAt
            : event.closesAt;
        const open = event.state === "open";
        const ended = event.state === "closed" || event.state === "finalized";
        const display = STATE_DISPLAY[event.state];
        const status = nominating ? "Taking nominations" : display.label;
        const tone: StatusTone = nominating ? "info" : display.tone;
        const when = nominating
          ? "Nominations close"
          : event.state === "scheduled"
            ? "Opens"
            : open
              ? "Closes"
              : "Closed";
        const left =
          date && !ended && event.state !== "paused" ? timeLeft(date, data.readAt, event.state === "scheduled") : null;
        const action = open
          ? "Vote now"
          : nominating
            ? "Nominate"
            : ended && event.resultsPublic
              ? "See results"
              : "View";
        return (
          <li key={event.slug}>
            <Link
              href={nominating ? `${publicEventPath(event.slug)}/nominate` : publicEventPath(event.slug)}
              className="group bg-card shadow-card focus-visible:ring-ring grid overflow-hidden rounded-2xl transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_var(--border),0_18px_40px_-20px_oklch(0_0_0/0.35)] focus-visible:ring-2 focus-visible:outline-none motion-reduce:hover:translate-y-0 @2xl:grid-cols-[17rem_minmax(0,1fr)]"
            >
              <span className="relative block overflow-hidden">
                <EventThumb
                  theme={event.theme ?? data.site.theme}
                  cover={event.cover}
                  className="transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100 @2xl:aspect-auto @2xl:h-full @2xl:min-h-44"
                />
                <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-xs font-semibold text-neutral-900 shadow-sm">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[tone])} />
                  {status}
                </span>
              </span>
              <span className="flex min-w-0 flex-col gap-5 p-5 @2xl:p-6">
                <span className="grid gap-1.5">
                  <span className="text-xl leading-tight font-semibold tracking-tight">{event.name}</span>
                  {event.summary && (
                    <span className="text-muted-foreground line-clamp-2 leading-relaxed">{event.summary}</span>
                  )}
                </span>
                <span className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t pt-4">
                  <span className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
                    {date && (
                      <span className="flex items-center gap-1.5">
                        <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                        {when} {formatMoment(date, data.timeZone)}
                      </span>
                    )}
                    {left && (
                      <span className="text-foreground flex items-center gap-1.5 font-medium">
                        <Hourglass className="size-4 shrink-0" aria-hidden="true" />
                        {left}
                      </span>
                    )}
                    {typeof event.ballots === "number" && !nominating && (
                      <span className="flex items-center gap-1.5">
                        <Vote className="size-4 shrink-0" aria-hidden="true" />
                        <span className="text-foreground font-medium tabular-nums">{formatNumber(event.ballots)}</span>
                        ballot{event.ballots === 1 ? "" : "s"}
                      </span>
                    )}
                  </span>
                  <span
                    className={
                      open || nominating
                        ? cn(
                            "bg-primary text-primary-foreground flex h-11 shrink-0 items-center justify-center gap-2 px-5 font-semibold transition-[filter] group-hover:brightness-110",
                            radius,
                          )
                        : "text-foreground flex shrink-0 items-center gap-1.5 text-sm font-semibold"
                    }
                  >
                    {action}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** A section the owner turned on but has not filled: shown only in their preview, with where to fill it. */
function OwnerHint({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="text-muted-foreground grid justify-items-center gap-1 rounded-2xl border border-dashed px-6 py-8 text-center text-sm">
      <span className="text-foreground font-semibold">{title}</span>
      <span>{hint}</span>
      <span className="text-xs">Visitors do not see this until it has something in it.</span>
    </div>
  );
}

function SectionHeading({ eyebrow, title, count }: { eyebrow: string; title: string; count?: number }) {
  return (
    <div className="grid content-start gap-1.5">
      <p className="text-primary flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase">
        {eyebrow}
        {count !== undefined && (
          <span className="bg-primary/10 rounded-full px-2 py-0.5 tracking-normal tabular-nums">{count}</span>
        )}
      </p>
      <h2 className="font-display text-2xl font-semibold @3xl:text-3xl">{title}</h2>
    </div>
  );
}

/** The vote to act on now, beside the headline: its picture, how long is left and the button. */
function Spotlight({ data, event, radius }: { data: SiteData; event: SiteData["events"][number]; radius: string }) {
  const open = event.state === "open";
  const date = open ? event.closesAt : event.state === "scheduled" ? event.opensAt : null;
  const left = date ? timeLeft(date, data.readAt, event.state === "scheduled") : null;
  return (
    <Link
      href={publicEventPath(event.slug)}
      className="group bg-card text-card-foreground focus-visible:ring-ring grid overflow-hidden rounded-2xl shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_20px_48px_-20px_oklch(0_0_0/0.45)] outline-none focus-visible:ring-2"
    >
      <span className="relative block overflow-hidden">
        <EventThumb
          theme={event.theme ?? data.site.theme}
          cover={event.cover}
          className="aspect-[16/9] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
        />
        <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-xs font-semibold text-neutral-900 shadow-sm">
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[STATE_DISPLAY[event.state].tone])} />
          {open ? "Open now" : STATE_DISPLAY[event.state].label}
        </span>
      </span>
      <span className="grid gap-4 p-5">
        <span className="grid gap-1">
          <span className="text-lg leading-tight font-semibold tracking-tight">{event.name}</span>
          {left && (
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Hourglass className="size-4 shrink-0" aria-hidden="true" />
              {left}
            </span>
          )}
        </span>
        <span
          className={cn(
            "bg-primary text-primary-foreground flex h-11 items-center justify-center gap-2 px-5 font-semibold transition-[filter] group-hover:brightness-110",
            radius,
          )}
        >
          {open ? "Vote now" : "View"}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

/** What every voter does, true of every event; shown until the owner turns it off. */
const STEPS = [
  {
    icon: LogIn,
    title: "Sign in or use your code",
    text: "Use the account or the access code your organizers gave you.",
  },
  {
    icon: ListChecks,
    title: "Make your choices",
    text: "Read each question, choose, and check it all before you send it.",
  },
  {
    icon: ReceiptText,
    title: "Keep your receipt",
    text: "A code that shows your ballot was counted, never what you chose.",
  },
];

const contactLink =
  "bg-card shadow-card hover:bg-muted/60 focus-visible:ring-ring flex items-center gap-3 rounded-xl p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none";

/** The first paragraph of the About text, for under the headline. */
function firstParagraph(about: string) {
  const first = about.split(/\n\s*\n/)[0].trim();
  return first.length > 220 ? `${first.slice(0, 217).trimEnd()}…` : first;
}

const hostOf = (href: string) => {
  try {
    return new URL(href).host.replace(/^www\./, "");
  } catch {
    return href;
  }
};

/**
 * The organization's public website. The website editor's preview draws this same component with `preview`, which
 * also shows the sections the owner turned on but has not filled yet, as the booking sites do.
 */
export function SiteView({ data, preview = false }: { data: SiteData; preview?: boolean }) {
  const { site } = data;
  const current = data.events.filter(
    (e) => e.state === "open" || e.state === "paused" || e.state === "scheduled" || e.state === "draft",
  );
  const past = data.events.filter((e) => e.state === "closed" || e.state === "finalized");
  const openNow = current.filter((e) => e.state === "open");
  const shown = visibleSections(site, preview);
  const radius = BUTTON_RADIUS[site.buttonShape];
  const facts = (
    [
      [openNow.length, "open now", Vote],
      [current.length - openNow.length, "coming up", CalendarClock],
      [past.length, "held", ReceiptText],
    ] as [number, string, LucideIcon][]
  ).filter(([value]) => value > 0);
  // The vote a visitor most likely came for: one open now, else the next to open.
  const spotlight = openNow[0] ?? current.find((e) => e.state === "scheduled");
  const links = (
    [
      ["Website", site.website, Globe],
      ["Facebook", site.facebook, FacebookIcon],
      ["Instagram", site.instagram, InstagramIcon],
    ] as const
  ).filter(([, href]) => href);
  return (
    <div style={themeStyle(site.theme)} className="@container">
      {site.notice && (
        <p className="bg-primary text-primary-foreground px-5 py-2.5 text-center text-sm font-medium text-balance">
          {site.notice}
        </p>
      )}
      <Cover theme={site.theme} photo={site.banner}>
        <div
          className={cn(
            "mx-auto grid max-w-5xl items-end gap-10 px-5 py-14 @2xl:px-8 @3xl:py-20",
            spotlight && "@3xl:grid-cols-[minmax(0,1fr)_20rem]",
            // Over a photo the words sit low, where the darkening is, and the banner is tall enough to show it.
            site.banner && "min-h-[24rem] pt-28 @3xl:min-h-[30rem]",
          )}
        >
          <div className="grid content-end gap-7">
            {data.logoUrl && (
              <span className="w-fit rounded-full bg-white p-1 shadow-lg shadow-black/20">
                <UserAvatar name={data.name} src={data.logoUrl} size="xl" />
              </span>
            )}
            <div className="grid gap-4">
              {site.headline && (
                <p className="text-sm font-semibold tracking-[0.14em] text-white/75 uppercase">{data.name}</p>
              )}
              <h1 className="max-w-3xl text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance @3xl:text-6xl">
                {site.headline || data.name}
              </h1>
              <p className="max-w-2xl text-lg text-pretty text-white/85">
                {site.about
                  ? firstParagraph(site.about)
                  : `Every vote ${data.name} runs, in one place. Find yours below.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <a
                href={openNow.length === 1 ? publicEventPath(openNow[0].slug) : "#votes"}
                className={cn(
                  "inline-flex h-12 items-center gap-2 bg-white px-6 font-semibold text-black transition-colors outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/70",
                  radius,
                )}
              >
                {openNow.length === 1 ? "Vote now" : "See the votes"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              {facts.length > 0 && (
                <dl className="flex flex-wrap divide-x divide-white/20">
                  {facts.map(([value, label, Icon]) => (
                    <div key={label} className="flex items-center gap-2 px-4 first:pl-0 last:pr-0">
                      <Icon className="size-4 text-white/70" aria-hidden="true" />
                      <dt className="order-last text-sm text-white/80">{label}</dt>
                      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
          {spotlight && (
            <div className="hidden @3xl:block">
              <Spotlight data={data} event={spotlight} radius={radius} />
            </div>
          )}
        </div>
      </Cover>

      <div className="mx-auto grid max-w-5xl gap-16 px-5 py-14 @2xl:px-8 @3xl:py-20">
        <section id="votes" className="grid scroll-mt-20 gap-6">
          <SectionHeading eyebrow="Votes" title="Now and upcoming" count={current.length || undefined} />
          {current.length === 0 ? (
            <div className="bg-card shadow-card rounded-2xl">
              <EmptyState
                compact
                icon={Vote}
                title="No voting right now"
                description={`When ${data.name} opens a vote or takes nominations, it appears here.`}
              />
            </div>
          ) : (
            <EventList data={data} events={current} radius={radius} />
          )}
        </section>

        {shown.howItWorks && (
          <section className="grid gap-6">
            <SectionHeading eyebrow="Voting" title="How it works" />
            <ol className="grid gap-3 @2xl:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="bg-card shadow-card grid content-start gap-3 rounded-2xl p-5">
                  <span className="flex items-center justify-between">
                    <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                      <step.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-muted-foreground font-mono text-sm">0{index + 1}</span>
                  </span>
                  <span className="font-semibold tracking-tight">{step.title}</span>
                  <span className="text-muted-foreground text-sm leading-relaxed">{step.text}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {shown.about && (
          <section className="grid gap-6 @3xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <SectionHeading eyebrow="About" title="Who we are" />
            {shown.filled.about ? (
              <p className="text-foreground/85 max-w-2xl text-lg leading-relaxed whitespace-pre-wrap">{site.about}</p>
            ) : (
              <OwnerHint title="Say who you are" hint="Write a few lines under Words." />
            )}
          </section>
        )}

        {shown.faq && (
          <section className="grid gap-6 @3xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <SectionHeading eyebrow="Questions" title="Good to know" />
            {shown.filled.faq ? (
              <div className="bg-card shadow-card divide-y rounded-2xl">
                {site.faq.map((item, index) => (
                  <details key={index} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="focus-visible:ring-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 font-semibold focus-visible:ring-2 focus-visible:outline-none">
                      {item.q}
                      <Plus
                        className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-45"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="text-muted-foreground pb-4 leading-relaxed whitespace-pre-wrap">{item.a}</p>
                  </details>
                ))}
              </div>
            ) : (
              <OwnerHint title="Answer what voters ask" hint="Add questions under Sections." />
            )}
          </section>
        )}

        {shown.contact && (
          <section className="grid gap-6 @3xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <SectionHeading eyebrow="Contact" title="Get in touch" />
            {shown.filled.contact ? (
              <ul className="grid gap-3 @2xl:grid-cols-2">
                {site.email && (
                  <li>
                    <a href={`mailto:${site.email}`} className={contactLink}>
                      <Mail className="text-primary size-5 shrink-0" aria-hidden="true" />
                      <span className="grid min-w-0">
                        <span className="text-muted-foreground text-xs">Email</span>
                        <span className="truncate font-medium">{site.email}</span>
                      </span>
                    </a>
                  </li>
                )}
                {site.phone && (
                  <li>
                    <a href={`tel:${site.phone.replace(/[^0-9+]/g, "")}`} className={contactLink}>
                      <Phone className="text-primary size-5 shrink-0" aria-hidden="true" />
                      <span className="grid min-w-0">
                        <span className="text-muted-foreground text-xs">Phone</span>
                        <span className="truncate font-medium">{site.phone}</span>
                      </span>
                    </a>
                  </li>
                )}
                {links.map(([label, href, Icon]) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" className={contactLink}>
                      <Icon className="text-primary size-5 shrink-0" aria-hidden="true" />
                      <span className="grid min-w-0">
                        <span className="text-muted-foreground text-xs">{label}</span>
                        <span className="truncate font-medium">{hostOf(href)}</span>
                      </span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <OwnerHint title="Tell voters how to reach you" hint="Add an email, a phone or links under Contact." />
            )}
          </section>
        )}

        {site.showPast && past.length > 0 && (
          <section className="grid gap-6">
            <SectionHeading eyebrow="Archive" title="Past votes" count={past.length} />
            <EventList data={data} events={past} radius={radius} />
          </section>
        )}
      </div>
    </div>
  );
}
