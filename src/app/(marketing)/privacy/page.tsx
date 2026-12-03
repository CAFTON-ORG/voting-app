import type { Metadata } from "next";

import { LegalPage } from "@/components/marketing/legal-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="November 28, 2026">
      <p>
        This describes what {siteConfig.name} stores when organizations run votes and when people vote. The organization
        running a vote decides why voter information is collected; {siteConfig.name} processes it for them.
      </p>
      <h2>What is stored</h2>
      <ul>
        <li>For people who manage votes: name, email address and profile photo from Google, and their role.</li>
        <li>
          For listed voters: the name, email address and group the organizer entered, and a hash of any access code.
        </li>
        <li>
          For people who vote: that the account or code voted, when, and for signed-in voters their email address.
        </li>
        <li>
          For people who nominate someone: their email address, and the name, details and reason they filed. The
          organizer sees all of it. An accepted name, its details and the reason appear on the ballot.
        </li>
        <li>Ballots: the choices, with no name and no time.</li>
      </ul>
      <h2>Ballot privacy</h2>
      <p>
        Organizers cannot see who chose what in the product, and counts stay hidden while voting is open. When voting
        closes, ballots are rewritten in random order. The separation is not cryptographic: while voting is open, a
        person with direct access to the database could connect a voter to a ballot, and backups or database logs made
        before sealing keep that link until they expire.
      </p>
      <h2>Who it is shared with</h2>
      <p>
        When an organizer emails the voter list, each voter&apos;s address and name are passed to our email provider to
        deliver that message. After results are final, an organizer can erase the names and email addresses held for an
        event, including who filed each nomination; ballot counts and receipts remain.
      </p>
      <p>
        We do not sell personal information or use it for advertising. Hosting, database, sign-in and email providers
        process it only to run the service.
      </p>
      <h2>Keeping and removing</h2>
      <p>
        Voting records are kept with the event so its result can be checked. To ask for your information to be
        corrected, exported or removed, contact the organization running the vote, or email contact@cafton.com.
      </p>
    </LegalPage>
  );
}
