import type { Metadata } from "next";

import { PageHero } from "@/components/marketing/page-hero";
import { Faq, FinalCta, Security } from "@/components/marketing/sections";
import { marketing } from "@/config/marketing";

export const metadata: Metadata = {
  title: "Security",
  description: marketing.security.description,
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return (
    <>
      <PageHero eyebrow="Security" title={marketing.security.title} description={marketing.security.description} />
      <Security headed={false} />
      <Faq />
      <FinalCta />
    </>
  );
}
