import type { ThemeId } from "@/config/themes";

export interface VotingType {
  slug: string;
  /** The template in features/events/rules/templates.ts this kind starts from. */
  template: string;
  label: string;
  short: string;
  title: string;
  description: string;
  points: string[];
  icon: string;
  theme: ThemeId;
}

/** One marketing page per kind of vote. Everything said here must be true of the product today. */
export const VOTING_TYPES: VotingType[] = [
  {
    slug: "student-elections",
    template: "student-election",
    label: "Student elections",
    short: "Officers by position, for your school accounts.",
    title: "Student elections without paper or queues",
    description: "Students vote once with their school Google account, on any phone.",
    points: [
      "Limit voting to your school's email domains",
      "Pick one for each office, or several for a council",
      "Let voters abstain",
      "Introduce every candidate with a photo and a few words",
    ],
    icon: "school",
    theme: "petrol",
  },
  {
    slug: "pageants-and-peoples-choice",
    template: "peoples-choice",
    label: "Pageants and people's choice",
    short: "One vote for each award, open to your audience.",
    title: "People's choice voting your audience will share",
    description: "A page with every contestant, a countdown, and one vote per Google account for each award.",
    points: [
      "Contestant photos and profiles",
      "A page in your colors to share anywhere",
      "Totals stay hidden until voting closes",
      "Publish the results when you are ready",
    ],
    icon: "star",
    theme: "brick",
  },
  {
    slug: "awards",
    template: "awards",
    label: "Awards nights",
    short: "Many categories, one winner each.",
    title: "Awards voting with as many categories as you need",
    description: "Your members vote on every category in a single ballot.",
    points: [
      "Add each category with its nominees",
      "Vote by your own list of members",
      "Ties are shown as ties, never guessed",
      "Download the results for your script",
    ],
    icon: "trophy",
    theme: "ochre",
  },
  {
    slug: "board-elections",
    template: "board",
    label: "Boards and associations",
    short: "Co-ops, homeowners and clubs.",
    title: "Board elections for members with or without email",
    description: "Hand every member a one-time code on a printed slip, or send voting to their Google account.",
    points: [
      "Print code slips or download them",
      "Elect several seats at once",
      "See turnout by member group",
      "Every change is written to an activity log",
    ],
    icon: "building",
    theme: "ink",
  },
  {
    slug: "resolutions",
    template: "resolution",
    label: "Resolutions and motions",
    short: "Yes, no or abstain, on the record.",
    title: "Decide motions without a show of hands",
    description: "Put one resolution or many on a ballot for your members to approve or reject.",
    points: [
      "Yes, No and Abstain, with a quorum",
      "Majority, two thirds or three quarters to pass",
      "Only listed members can vote",
      "A printable record for the minutes",
    ],
    icon: "check",
    theme: "forest",
  },
  {
    slug: "ranked-choice",
    template: "ranked",
    label: "Ranked choice",
    short: "Find the winner most people accept.",
    title: "Ranked choice voting, counted round by round",
    description: "Voters put the choices in order. The last placed drop out until one has a majority.",
    points: [
      "Rank with large up and down buttons",
      "Every round is shown with its counts",
      "Level results are reported as a tie",
      "Included from the Starter plan",
    ],
    icon: "list",
    theme: "plum",
  },
  {
    slug: "contest-scoring",
    template: "contest",
    label: "Contest scoring",
    short: "Rate entries in pitches and showcases.",
    title: "Score entries and let the averages decide",
    description: "Give judges or members one-time codes and have them rate every entry.",
    points: [
      "Scales up to 10",
      "Ranked by average score",
      "Codes for judges, no account needed",
      "Included from the Starter plan",
    ],
    icon: "gauge",
    theme: "cobalt",
  },
  {
    slug: "polls",
    template: "poll",
    label: "Polls",
    short: "One question, answered in a minute.",
    title: "A quick poll that counts each person once",
    description: "Ask one question and share the link.",
    points: [
      "One answer per Google account",
      "Pick one or several",
      "Optional public turnout",
      "Results published when you finalize",
    ],
    icon: "chart",
    theme: "petrol",
  },
];

export const votingTypeOf = (slug: string) => VOTING_TYPES.find((t) => t.slug === slug);
