import type { Metadata } from "next";

import { Hero } from "@/components/marketing/hero";
import { Ballot, Faq, FinalCta, PlansBand, Run, Security, Types, Website } from "@/components/marketing/sections";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name}: online voting for any kind of vote` },
  description: siteConfig.description,
  alternates: { canonical: "/" },
};

// Static, except the client islands: the sample ballot and the header's menus. All copy is in src/config.
export default function LandingPage() {
  return (
    <>
      <Hero />
      <Ballot />
      <Types />
      <Website />
      <Security />
      <Run />
      <PlansBand />
      <Faq />
      <FinalCta />
    </>
  );
}
