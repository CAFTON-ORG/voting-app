import type { Metadata } from "next";

import { LegalPage } from "@/components/marketing/legal-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="November 27, 2026">
      <p>
        These terms cover early access to {siteConfig.name}. They are a plain-language draft and have not yet had legal
        review.
      </p>
      <h2>Your votes</h2>
      <ul>
        <li>You are responsible for who you invite to vote, the rules of your vote and how you use its result.</li>
        <li>Only add voter information you are allowed to use.</li>
        <li>
          Check that online voting is permitted by your bylaws or the rules that apply to you. {siteConfig.name} is not
          for government elections.
        </li>
      </ul>
      <h2>Acceptable use</h2>
      <p>
        Do not impersonate others, collect information under false pretences, or try to cast ballots you are not
        entitled to. We may suspend an organization that does.
      </p>
      <h2>Service</h2>
      <p>
        Early access is offered as it is, without a guarantee of availability. Test your event before it matters and
        keep your own records of important results.
      </p>
      <h2>Contact</h2>
      <p>Questions: contact@cafton.com.</p>
    </LegalPage>
  );
}
