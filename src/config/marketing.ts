import { siteConfig } from "@/config/site";
import { menu } from "@/config/marketing-menu";

/**
 * All landing-page copy lives here so it can change without touching components. Everything stated
 * here must be true of the product today: no invented customers, quotes, logos or ratings. Plan limits
 * come from features/plans/rules, the same numbers the Plans page shows.
 */
export const marketing = {
  menu,
  links: [
    { href: "/pricing", label: "Pricing" },
    { href: "/#faq", label: "FAQ" },
  ],

  hero: {
    title: "Run any vote. Stand behind the result.",
    description: `${siteConfig.name} gives elections, awards, resolutions, contests and polls their own page, one ballot for each eligible person, and a count you can explain.`,
    primaryCta: { href: "/sign-in", label: "Start free" },
    secondaryCta: { href: "#ballot", label: "Try a ballot" },
    note: "Early access. No card needed.",
  },

  ballot: {
    title: "Five ways to vote, one ballot",
    description: "Mix them in the same event. Try each one here; this sample records nothing.",
  },

  types: {
    title: "Whatever you are deciding",
    description:
      "Start from a ready-made ballot for the kind of vote you run. Change anything, or begin with an empty one.",
  },

  website: {
    title: "Show it off before anyone votes",
    description:
      "Every organization gets a public page, and every vote gets its own: candidates with photos, the schedule, who may vote, and one clear button.",
    sections: [
      "Your name, logo and color",
      "Candidate photos and profiles",
      "Opening and closing times",
      "A notice for last-minute messages",
      "A live preview while you edit",
      "Results on the same address",
    ],
  },

  security: {
    title: "Built so the count can be trusted",
    description: "The rules live in the database, not only in the screens.",
    items: [
      {
        title: "One ballot per person",
        body: "A unique record per voter makes a second ballot impossible, even if two requests arrive at once.",
      },
      {
        title: "Ballots are sealed",
        body: "Ballots hold no name and no time. When voting closes they are rewritten in random order.",
      },
      {
        title: "Counts stay hidden",
        body: "Nobody, organizers included, sees totals for a choice while voting is open.",
      },
      {
        title: "Receipts",
        body: "Each voter gets a code that confirms their ballot is recorded, without showing their choice.",
      },
      {
        title: "A locked ballot",
        body: "Questions, choices and eligibility cannot be edited once voting opens.",
      },
      {
        title: "An activity log",
        body: "Opening, closing, schedule changes and voter list changes are recorded with who made them.",
      },
    ],
    honest:
      "The separation between voters and ballots is not cryptographic. While voting is open, someone with direct access to the database could connect them. Backups taken before sealing keep that link until they expire.",
  },

  run: {
    title: "One dashboard from setup to results",
    description: "For the people who run the vote.",
    items: [
      { title: "Build the ballot", body: "Add questions and paste in a whole list of candidates at once." },
      { title: "Choose who votes", body: "Google accounts, your email domain, a voter list or one-time codes." },
      { title: "Set the times", body: "Voting opens and closes by itself, or you press the button." },
      { title: "Invite and remind", body: "Email your voter list, and remind only the people who have not voted." },
      { title: "Watch turnout", body: "See how many voted, never what they chose." },
      {
        title: "Count",
        body: "Winners, ties, ranked rounds, quorum and pass thresholds, with a record to print and sign.",
      },
      {
        title: "Work as a team",
        body: "Owners, managers, election officers and auditors each see and do only what their role allows.",
      },
    ],
  },

  plans: {
    title: "Free to start",
    description: "Run your first vote on the Free plan.",
    note: "Early access: paid plans are arranged with the Cafton team. Prices are not published yet.",
  },

  faq: {
    title: "Questions",
    items: [
      {
        q: "Do voters need an account?",
        a: "They sign in with Google, so each person is counted once. For events that use access codes they need no account at all.",
      },
      {
        q: "Can the organizer see how I voted?",
        a: "No screen shows it. Your participation is recorded separately from your ballot, and ballots are sealed when voting closes. The separation is not cryptographic, so someone with direct database access could connect them while voting is open.",
      },
      {
        q: "Can someone vote twice?",
        a: "The database allows one ballot for each account or code in an event.",
      },
      {
        q: "Can we vote without email?",
        a: "Yes. Make one-time access codes, print the slips and hand them out.",
      },
      {
        q: "What happens if a candidate withdraws?",
        a: "Withdraw them. They leave the ballot for people who have not voted yet, ballots already cast are kept, and the results say so.",
      },
      {
        q: "How long do you keep voters' names?",
        a: "Once results are final, an organizer can erase the names and email addresses of that event. The count and the receipts stay.",
      },
      {
        q: "Can voting be reopened?",
        a: "The owner can reopen a closed vote with a written reason. Once results are finalized it can never be reopened.",
      },
    ],
  },

  cta: {
    title: "Set up your first vote",
    description: "Pick a starting point, add your choices and share the link.",
    button: { href: "/sign-in", label: "Start free" },
  },

  footer: {
    columns: [
      {
        title: "Product",
        links: [
          { href: "/#ballot", label: "Ballot" },
          { href: "/#website", label: "Your website" },
          { href: "/security", label: "Security" },
          { href: "/pricing", label: "Pricing" },
        ],
      },
      {
        title: "Voting types",
        links: [
          { href: "/voting-types/student-elections", label: "Student elections" },
          { href: "/voting-types/board-elections", label: "Boards and associations" },
          { href: "/voting-types/pageants-and-peoples-choice", label: "People's choice" },
          { href: "/voting-types/awards", label: "Awards" },
        ],
      },
      {
        title: "Company",
        links: [
          { href: "/privacy", label: "Privacy" },
          { href: "/terms", label: "Terms" },
          { href: "/sign-in", label: "Sign in" },
        ],
      },
    ],
  },
};
