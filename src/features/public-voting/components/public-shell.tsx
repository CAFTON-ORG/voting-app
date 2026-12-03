import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, EyeOff, Globe, Mail, Phone, ReceiptText, UserCheck } from "lucide-react";

import { A11yMenu } from "@/components/shared/a11y-menu";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { FooterLight } from "@/components/shared/footer-light";
import { FacebookIcon, InstagramIcon } from "@/components/shared/social-icons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { siteConfig } from "@/config/site";
import { themeOf, themeStyle } from "@/config/themes";
import type { SiteContact } from "@/features/org-site/rules/site";
import { publicSitePath } from "@/lib/public-url";

export interface PublicOrganization {
  name: string;
  slug: string;
  logoUrl: string | null;
  poweredBy: boolean;
  contact?: SiteContact;
}

/** What every voter can count on, whichever organization runs the vote. Each is enforced by the app, not promised. */
const PROMISES = [
  { icon: EyeOff, title: "Choices never shown with names", text: "Results count ballots, never who cast them." },
  { icon: UserCheck, title: "One ballot per voter", text: "Each account or code votes once." },
  { icon: ReceiptText, title: "A receipt for every ballot", text: "Check that yours was counted." },
];

const socialPill =
  "inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-white/[0.07] px-3.5 font-medium text-white/90 outline-none transition-colors hover:bg-white/[0.16] focus-visible:ring-2 focus-visible:ring-white/60";

const footerLink =
  "inline-flex items-center gap-2.5 rounded-md text-white/75 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60";

/**
 * The foot of every voter-facing page, as on the booking sites: a deep band in the organization's color, who they are
 * with a line about them, how to reach them, where to go next, and a quiet legal strip.
 */
export function PublicFooter({
  organization,
  theme,
  siteHome,
}: {
  organization: PublicOrganization;
  theme: string;
  siteHome: boolean;
}) {
  const { contact } = organization;
  const hasContact = Boolean(
    contact && (contact.email || contact.phone || contact.website || contact.facebook || contact.instagram),
  );
  const year = new Date().getFullYear();
  return (
    <footer
      className="@container relative isolate overflow-hidden text-white"
      // The theme's color, deepened towards black, so the page closes the same way in light and in dark.
      style={{ backgroundColor: `color-mix(in oklch, ${themeOf(theme).primary} 30%, oklch(0.11 0 0))` }}
    >
      <FooterLight tint={themeOf(theme).onDark ?? themeOf(theme).primary} />
      <div className="relative mx-auto grid max-w-5xl gap-10 px-4 pt-16 pb-20 sm:px-6 @3xl:pb-32">
        <div className="grid gap-10 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-4">
            <span className="flex items-center gap-3">
              <span className="rounded-full ring-1 ring-white/25">
                <UserAvatar name={organization.name} src={organization.logoUrl} size="lg" />
              </span>
              <span className="text-lg font-semibold tracking-tight">{organization.name}</span>
            </span>
            <p className="line-clamp-3 max-w-sm leading-relaxed text-white/70">
              {contact?.about || `Every vote ${organization.name} runs, in one place.`}
            </p>
            <Link
              href={`${publicSitePath(organization.slug)}#votes`}
              className="mt-1 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition-colors outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60"
            >
              See all votes <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {hasContact && contact && (
            <section aria-label="Contact" className="grid content-start gap-3 text-sm">
              <h2 className="text-xs font-semibold tracking-[0.14em] text-white/55 uppercase">Get in touch</h2>
              {contact.email && (
                <a href={`mailto:${contact.email}`} className={`${footerLink} break-all`}>
                  <Mail className="size-4 shrink-0" aria-hidden="true" /> {contact.email}
                </a>
              )}
              {contact.phone && (
                <a href={`tel:${contact.phone.replace(/[^0-9+]/g, "")}`} className={footerLink}>
                  <Phone className="size-4 shrink-0" aria-hidden="true" /> {contact.phone}
                </a>
              )}
              {(contact.website || contact.facebook || contact.instagram) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {contact.website && (
                    <a href={contact.website} target="_blank" rel="noopener noreferrer" className={socialPill}>
                      <Globe className="size-4" aria-hidden="true" /> Website
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                  {contact.facebook && (
                    <a href={contact.facebook} target="_blank" rel="noopener noreferrer" className={socialPill}>
                      <FacebookIcon className="size-4" aria-hidden="true" /> Facebook
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                  {contact.instagram && (
                    <a href={contact.instagram} target="_blank" rel="noopener noreferrer" className={socialPill}>
                      <InstagramIcon className="size-4" aria-hidden="true" /> Instagram
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
              )}
            </section>
          )}
          <nav aria-label="Footer" className="grid content-start gap-3 text-sm">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-white/55 uppercase">Explore</h2>
            {!siteHome && (
              <Link href={publicSitePath(organization.slug)} className={footerLink}>
                {organization.name}&apos;s website
              </Link>
            )}
            <Link href="/privacy" className={footerLink}>
              Privacy
            </Link>
            <Link href="/terms" className={footerLink}>
              Terms
            </Link>
            <Link href="/security" className={footerLink}>
              How your vote is protected
            </Link>
          </nav>
        </div>
        <ul className="grid gap-3 border-t border-white/15 pt-8 text-sm @2xl:grid-cols-3">
          {PROMISES.map((promise) => (
            <li key={promise.title} className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06]">
                <promise.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="grid gap-0.5">
                <span className="font-semibold">{promise.title}</span>
                <span className="text-white/60">{promise.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 border-t border-white/15 pt-6 text-sm text-white/60 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <p>
            &copy; {year} {organization.name}
          </p>
          {organization.poweredBy && (
            <Link
              href="/"
              className="rounded-sm transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
            >
              Voting by <span className="font-medium text-white">{siteConfig.name}</span>
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}

/** The bar across the top of every voter-facing page: who runs it, and the reading and theme controls. */
export function PublicHeader({
  organization,
  controls = true,
}: {
  organization: PublicOrganization;
  controls?: boolean;
}) {
  return (
    <header className="bg-card/85 supports-[backdrop-filter]:bg-card/70 sticky top-0 z-20 border-b backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href={publicSitePath(organization.slug)}
          className="focus-visible:ring-ring flex min-w-0 items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:outline-none"
        >
          <UserAvatar name={organization.name} src={organization.logoUrl} size="lg" />
          <span className="line-clamp-2 leading-tight font-semibold tracking-tight break-words">
            {organization.name}
          </span>
        </Link>
        {controls && (
          <div className="flex shrink-0 items-center gap-1">
            <A11yMenu />
            <ThemeToggle />
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * The open layout of every voter-facing page: the organization's name and logo, large controls, no dashboard
 * chrome, phone first.
 */
export function PublicShell({
  organization,
  theme,
  siteHome = false,
  children,
}: {
  organization: PublicOrganization;
  theme: string;
  /** Set on the organization's own website, whose footer then needs no link back to it. */
  siteHome?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col" style={themeStyle(theme)}>
      <PublicHeader organization={organization} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter organization={organization} theme={theme} siteHome={siteHome} />
    </div>
  );
}
