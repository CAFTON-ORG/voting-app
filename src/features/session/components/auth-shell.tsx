import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Globe, ShieldCheck, Smartphone } from "lucide-react";

import { Brand } from "@/components/shared/brand";
import { Reveal } from "@/components/shared/reveal";

/** What the product does for an organizer, said plainly. Only things that are true today. */
const POINTS = [
  {
    icon: Globe,
    title: "A page for every vote",
    text: "Candidates, photos and the schedule at an address you can share.",
  },
  {
    icon: Smartphone,
    title: "Voting that works on any phone",
    text: "One ballot for each eligible person, with no app to install.",
  },
  {
    icon: ShieldCheck,
    title: "Sealed ballots and receipts",
    text: "Counts stay hidden until voting closes, and voters can check theirs was kept.",
  },
] as const;

/**
 * The layout every account page shares (sign-in, sign-up, reset, setup, invitations): the form on the left, with a
 * way back and the brand above it, and on a wide screen a black panel on the right saying what the
 * product does. On a phone it is just the form.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
      <main id="main" className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="Cafton home"
            className="focus-visible:ring-ring rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <Brand />
          </Link>
          <Link
            href="/"
            className="group text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-2 rounded-md text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            Back to website
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-12">
          <Reveal className="w-full max-w-sm">
            <h1 className="text-4xl tracking-tight text-balance">{title}</h1>
            {description && <p className="text-muted-foreground mt-3 mb-8 text-base text-pretty">{description}</p>}
            {!description && <div className="mb-8" />}
            {children}
            {footer && <div className="text-muted-foreground mt-8 border-t pt-6 text-center text-sm">{footer}</div>}
          </Reveal>
        </div>
      </main>

      <aside
        aria-hidden="true"
        className="dark bg-background text-foreground hidden border-l border-white/10 lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20 [.dark_&]:bg-[oklch(0.175_0_0)]"
      >
        <div className="grid max-w-md gap-10">
          <p className="font-display text-4xl leading-[1.15] font-semibold text-balance xl:text-5xl">
            Run any vote, and stand behind the result.
          </p>
          <ul className="grid divide-y border-y">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 py-5">
                <Icon className="text-muted-foreground mt-0.5 size-5 shrink-0" />
                <span className="grid gap-1">
                  <span className="font-semibold">{title}</span>
                  <span className="text-muted-foreground text-sm leading-relaxed">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
