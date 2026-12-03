import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { marketing } from "@/config/marketing";
import { VOTING_TYPES } from "@/config/voting-types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { BallotDemo } from "./ballot-demo";
import { Reveal, RevealItem } from "./motion";
import { PlanCards } from "./plan-cards";

/**
 * One section of a page. The heading sits on the left with the content under it, or, with `split`, beside it on a wide
 * screen.
 */
export function Band({
  id,
  title,
  description,
  tone = "paper",
  split = false,
  headed = true,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  tone?: "paper" | "paper-2" | "deep";
  split?: boolean;
  /** False where the page's own heading has just said this, so it is kept for screen readers only. */
  headed?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "scroll-mt-20",
        tone === "paper" && "bg-mk-paper text-mk-ink",
        tone === "paper-2" && "bg-mk-paper-2 text-mk-ink",
        tone === "deep" && "dark bg-mk-deep text-mk-on-deep",
      )}
    >
      <div
        className={cn(
          "mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-16 sm:px-8 md:py-24",
          split && "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-16",
        )}
      >
        <Reveal className={headed ? "max-w-2xl" : "sr-only"}>
          <h2 id={`${id}-title`} className="font-display text-3xl leading-[1.12] text-balance sm:text-4xl lg:text-5xl">
            {title}
          </h2>
          {description && (
            <p
              className={cn(
                "mt-4 text-lg leading-relaxed text-pretty",
                tone === "deep" ? "text-mk-on-deep-soft" : "text-mk-ink-soft",
              )}
            >
              {description}
            </p>
          )}
        </Reveal>
        <Reveal delay={0.1}>{children}</Reveal>
      </div>
    </section>
  );
}

export function Ballot() {
  const { ballot } = marketing;
  return (
    <Band id="ballot" title={ballot.title} description={ballot.description} split>
      <BallotDemo />
    </Band>
  );
}

/** The kinds of vote as a ruled list. On a page about one of them, `except` leaves it out and a few others are shown. */
export function Types({ except, limit }: { except?: string; limit?: number } = {}) {
  const shown = VOTING_TYPES.filter((type) => type.slug !== except).slice(0, limit);
  return (
    <Band
      id="types"
      title={except ? "Other kinds of vote" : marketing.types.title}
      description={except ? undefined : marketing.types.description}
      tone="paper-2"
    >
      <ul className="border-mk-line grid gap-x-12 border-t md:grid-cols-2">
        {shown.map((type, i) => (
          <RevealItem as="li" key={type.slug} index={i % 2} className="border-mk-line border-b">
            <Link
              href={`/voting-types/${type.slug}`}
              className="group focus-visible:ring-ring flex items-center gap-4 rounded-sm py-5 focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="grid min-w-0 flex-1">
                <span className="text-lg font-semibold group-hover:underline">{type.label}</span>
                <span className="text-mk-ink-soft">{type.short}</span>
              </span>
              <ArrowRight
                className="size-5 shrink-0 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </RevealItem>
        ))}
      </ul>
      {limit && shown.length < VOTING_TYPES.length - (except ? 1 : 0) && (
        <Link
          href="/#types"
          className="text-mk-ink mt-6 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
        >
          See every kind of vote <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </Band>
  );
}

export function CheckList({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
      {lines.map((line) => (
        <li key={line} className="flex items-start gap-3 text-lg leading-snug">
          <span className="bg-mk-accent text-mk-on-accent mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
          {line}
        </li>
      ))}
    </ul>
  );
}

export function Website() {
  const { website } = marketing;
  return (
    <Band id="website" title={website.title} description={website.description} split>
      <CheckList lines={website.sections} />
      <Button
        size="lg"
        className="mt-10"
        render={
          <Link href="/sign-in">
            Make your page <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
    </Band>
  );
}

export function Security({ headed = true }: { headed?: boolean }) {
  const { security } = marketing;
  return (
    <Band id="security" title={security.title} description={security.description} tone="deep" headed={headed}>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        {security.items.map((item, i) => (
          <RevealItem
            as="li"
            key={item.title}
            index={i % 3}
            className="border-mk-deep-line grid content-start gap-2 border-t pt-5"
          >
            <h3 className="text-lg font-semibold">{item.title}</h3>
            <p className="text-mk-on-deep-soft leading-relaxed">{item.body}</p>
          </RevealItem>
        ))}
      </ol>
      <div className="border-mk-deep-line mt-12 grid max-w-3xl gap-2 border-t pt-6">
        <p className="text-sm font-semibold tracking-wide uppercase">What this does not do</p>
        <p className="text-mk-on-deep leading-relaxed">{security.honest}</p>
      </div>
    </Band>
  );
}

/** What the people running a vote can do, in the order they do it. */
export function RunList() {
  const { run } = marketing;
  return (
    <ol className="border-mk-line grid gap-x-12 border-t md:grid-cols-2">
      {run.items.map((item, i) => (
        <RevealItem
          as="li"
          key={item.title}
          index={i % 2}
          className="border-mk-line grid content-start gap-1 border-b py-5"
        >
          <h3 className="text-lg font-semibold">{item.title}</h3>
          <p className="text-mk-ink-soft leading-relaxed">{item.body}</p>
        </RevealItem>
      ))}
    </ol>
  );
}

export function Run() {
  const { run } = marketing;
  return (
    <Band id="run" title={run.title} description={run.description}>
      <RunList />
    </Band>
  );
}

export function PlansBand() {
  const { plans } = marketing;
  return (
    <Band id="plans" title={plans.title} description={plans.description} tone="paper-2">
      <PlanCards />
      <p className="text-mk-ink-soft mt-6 max-w-3xl text-sm">{plans.note}</p>
    </Band>
  );
}

export function Faq() {
  const { faq } = marketing;
  return (
    <Band id="faq" title={faq.title} split>
      <Accordion className="border-mk-line border-t">
        {faq.items.map((item) => (
          <AccordionItem key={item.q} value={item.q} className="border-mk-line border-b">
            <AccordionTrigger className="min-h-16 items-center gap-6 py-5 text-lg font-semibold hover:no-underline">
              {item.q}
            </AccordionTrigger>
            <AccordionContent>
              <p className="text-mk-ink-soft max-w-3xl pb-4 text-base leading-relaxed">{item.a}</p>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Band>
  );
}

export function FinalCta() {
  const { cta } = marketing;
  return (
    <section aria-labelledby="cta-title" className="border-mk-line bg-mk-paper-2 border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="grid gap-2">
          <h2 id="cta-title" className="font-display text-3xl text-balance sm:text-4xl">
            {cta.title}
          </h2>
          <p className="text-mk-ink-soft text-lg">{cta.description}</p>
        </div>
        <Button
          size="lg"
          className="shrink-0"
          render={
            <Link href={cta.button.href}>
              {cta.button.label} <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          }
        />
      </div>
    </section>
  );
}
