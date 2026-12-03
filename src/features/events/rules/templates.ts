import type { AccessMode, Method, PassRule, ResultsVisibility } from "../types/core";

export interface ContestTemplate {
  title: string;
  method: Method;
  minChoices?: number;
  maxChoices?: number;
  maxScore?: number;
  allowAbstain?: boolean;
  passRule?: PassRule;
}

export interface EventTemplate {
  id: string;
  label: string;
  description: string;
  access: AccessMode;
  resultsVisibility: ResultsVisibility;
  /** The word on the public page for what voters choose between. */
  optionWord: string;
  /** A starting point whose choices are answers rather than people or entries begins as a list. */
  choiceLayout?: "list";
  contests: ContestTemplate[];
}

/**
 * Starting points. Applying one copies it into the organization's event; every part can then be changed. They are
 * ordinary data: the ballot methods are the only thing fixed in code.
 */
export const TEMPLATES: readonly EventTemplate[] = [
  {
    id: "student-election",
    label: "Student council election",
    description: "Officers by position, with the option to abstain, for accounts at your school.",
    access: "domain",
    resultsVisibility: "voters",
    optionWord: "Candidates",
    contests: [
      { title: "President", method: "single", allowAbstain: true },
      { title: "Vice President", method: "single", allowAbstain: true },
      { title: "Senators", method: "multiple", maxChoices: 5, allowAbstain: true },
    ],
  },
  {
    id: "peoples-choice",
    label: "People's choice and pageants",
    description: "One vote for each award, open to anyone who signs in.",
    access: "account",
    resultsVisibility: "public",
    optionWord: "Contestants",
    contests: [{ title: "People's Choice", method: "single" }],
  },
  {
    id: "awards",
    label: "Awards night",
    description: "Many categories, one winner each, for the people on your list.",
    access: "list",
    resultsVisibility: "private",
    optionWord: "Nominees",
    contests: [
      { title: "Person of the Year", method: "single" },
      { title: "Team of the Year", method: "single" },
    ],
  },
  {
    id: "board",
    label: "Board or association election",
    description: "Elect several members at once, with one-time codes for members without email.",
    access: "code",
    resultsVisibility: "voters",
    optionWord: "Nominees",
    contests: [{ title: "Board members", method: "multiple", maxChoices: 5, allowAbstain: true }],
  },
  {
    id: "resolution",
    label: "Resolution or motion",
    description: "Yes, no or abstain, for a general assembly or committee.",
    access: "list",
    resultsVisibility: "voters",
    optionWord: "Answers",
    contests: [{ title: "Resolution 1", method: "yes_no", allowAbstain: true, passRule: "majority" }],
  },
  {
    id: "ranked",
    label: "Ranked election",
    description: "Voters rank the choices, so the winner has wide support.",
    access: "list",
    resultsVisibility: "voters",
    optionWord: "Candidates",
    contests: [{ title: "Chairperson", method: "ranked" }],
  },
  {
    id: "contest",
    label: "Contest scoring",
    description: "Rate every entry, for pitches, hackathons and showcases.",
    access: "code",
    resultsVisibility: "private",
    optionWord: "Entries",
    contests: [{ title: "Overall score", method: "score", maxScore: 10 }],
  },
  {
    id: "poll",
    label: "Quick poll",
    description: "One question for anyone with a Google account.",
    access: "account",
    resultsVisibility: "public",
    optionWord: "Choices",
    choiceLayout: "list",
    contests: [{ title: "Your question", method: "single" }],
  },
  {
    id: "blank",
    label: "Start from nothing",
    description: "An empty ballot to build yourself.",
    access: "account",
    resultsVisibility: "private",
    optionWord: "Choices",
    contests: [],
  },
];

export const templateOf = (id: string): EventTemplate =>
  TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[TEMPLATES.length - 1];

export const isTemplateId = (id: string) => TEMPLATES.some((t) => t.id === id);
