import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { marketing } from "@/config/marketing";

import { Reveal } from "./motion";
import { SpecimenBallot } from "./specimen-ballot";

/** The first screen: what the product does in large type with the two ways in, beside a ballot like the ones it makes. */
export function Hero() {
  const { hero } = marketing;
  return (
    <section aria-labelledby="hero-title" className="border-mk-line border-b">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-8 md:py-24 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Reveal>
          <h1 id="hero-title" className="text-5xl leading-[1.05] text-balance sm:text-6xl xl:text-7xl">
            {hero.title}
          </h1>
          <p className="text-mk-ink-soft mt-6 max-w-xl text-lg leading-relaxed text-pretty xl:text-xl">
            {hero.description}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button
              size="lg"
              render={
                <Link href={hero.primaryCta.href}>
                  {hero.primaryCta.label} <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              }
            />
            <Link
              href={hero.secondaryCta.href}
              className="group text-mk-ink inline-flex min-h-11 items-center gap-1.5 px-1 font-medium underline-offset-4 hover:underline"
            >
              {hero.secondaryCta.label}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
          <p className="text-mk-ink-soft mt-5">{hero.note}</p>
        </Reveal>
        <Reveal delay={0.12}>
          <SpecimenBallot />
        </Reveal>
      </div>
    </section>
  );
}
