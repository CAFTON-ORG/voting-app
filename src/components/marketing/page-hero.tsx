import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

import { Reveal } from "./motion";

/** The top of an inner marketing page: where you are, the title in large type, one line, and the way in. */
export function PageHero({
  eyebrow,
  title,
  description,
  trail = [],
  showPricing = true,
  children,
}: {
  /** The page's own name, shown last in the breadcrumb. */
  eyebrow: string;
  title: string;
  description: string;
  /** The section this page belongs to, between Home and the page itself: [{ label: "Product" }]. */
  trail?: { label: string; href?: string }[];
  /** The second button: on every page but the pricing page itself. */
  showPricing?: boolean;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="page-title" className="bg-mk-paper-2 border-mk-line border-b">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 md:py-16">
        <nav aria-label="Breadcrumb" className="text-mk-ink-soft mb-8 flex flex-wrap items-center gap-1.5 text-sm">
          <Link href="/" className="hover:text-mk-ink transition-colors">
            Home
          </Link>
          {trail.map((step) => (
            <span key={step.label} className="flex items-center gap-1.5">
              <ChevronRight className="size-3.5 opacity-60" aria-hidden="true" />
              {step.href ? (
                <Link href={step.href} className="hover:text-mk-ink transition-colors">
                  {step.label}
                </Link>
              ) : (
                <span>{step.label}</span>
              )}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <ChevronRight className="size-3.5 opacity-60" aria-hidden="true" />
            <span aria-current="page" className="text-mk-ink font-semibold">
              {eyebrow}
            </span>
          </span>
        </nav>
        <Reveal>
          <h1 id="page-title" className="max-w-4xl text-4xl leading-[1.08] text-balance sm:text-5xl lg:text-6xl">
            {title}
          </h1>
          <p className="text-mk-ink-soft mt-5 max-w-2xl text-lg leading-relaxed text-pretty xl:text-xl">
            {description}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              size="lg"
              render={
                <Link href="/sign-in">
                  Start free <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              }
            />
            {showPricing && <Button size="lg" variant="outline" render={<Link href="/pricing">See pricing</Link>} />}
          </div>
        </Reveal>
        {children}
      </div>
    </section>
  );
}
