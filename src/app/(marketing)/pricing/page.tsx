import type { Metadata } from "next";

import { PageHero } from "@/components/marketing/page-hero";
import { PlanCards } from "@/components/marketing/plan-cards";
import { Band, Faq, FinalCta } from "@/components/marketing/sections";
import { marketing } from "@/config/marketing";

export const metadata: Metadata = {
  title: "Pricing",
  description: marketing.plans.description,
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  const { plans } = marketing;
  return (
    <>
      <PageHero eyebrow="Pricing" title={plans.title} description={plans.description} showPricing={false} />
      <Band id="plans" title="Choose a plan">
        <PlanCards />
        <p className="text-mk-ink-soft mt-6 max-w-3xl text-sm">{plans.note}</p>
      </Band>
      <Faq />
      <FinalCta />
    </>
  );
}
