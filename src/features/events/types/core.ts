export const EVENT_STATES = ["draft", "scheduled", "open", "paused", "closed", "finalized"] as const;
export type EventState = (typeof EVENT_STATES)[number];

/** Who may cast a ballot. */
export const ACCESS_MODES = ["account", "domain", "list", "code"] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];

/** How the voter answers one contest. */
export const METHODS = ["single", "multiple", "yes_no", "ranked", "score"] as const;
export type Method = (typeof METHODS)[number];

/** Who may see results once voting has closed. */
export const RESULTS_VISIBILITY = ["private", "voters", "public"] as const;
export type ResultsVisibility = (typeof RESULTS_VISIBILITY)[number];

/** What a yes-or-no motion needs in order to pass. */
export const PASS_RULES = ["none", "majority", "two_thirds", "three_quarters"] as const;
export type PassRule = (typeof PASS_RULES)[number];

export interface OptionView {
  id: string;
  /** Its number on the ballot: its place among all the question's choices, withdrawn ones included. */
  number: number;
  name: string;
  subtitle: string;
  description: string;
  imagePath: string | null;
  withdrawn: boolean;
}

export interface ContestView {
  id: string;
  title: string;
  description: string;
  method: Method;
  minChoices: number;
  maxChoices: number;
  maxScore: number;
  allowAbstain: boolean;
  passRule: PassRule;
  options: OptionView[];
}

export interface EventSummary {
  id: string;
  slug: string;
  name: string;
  summary: string;
  state: EventState;
  opensAt: Date | null;
  closesAt: Date | null;
  access: AccessMode;
  archived: boolean;
  ballots: number;
  template: string;
  questions: number;
  /** People on the voter list; zero when the event has none. */
  voters: number;
  /** The voting page's color and cover photo, for the card's picture. */
  theme: string;
  cover: string;
  createdAt: Date;
}

export interface EventDetail extends Omit<EventSummary, "ballots" | "questions" | "voters" | "theme" | "cover"> {
  description: string;
  allowedDomains: string[];
  resultsVisibility: ResultsVisibility;
  showTurnout: boolean;
  /** Ballots needed before any motion can pass. */
  quorum: number | null;
  votersErasedAt: Date | null;
  nominationsOpen: boolean;
  nominationsCloseAt: Date | null;
  page: unknown;
  sealedAt: Date | null;
  finalizedAt: Date | null;
  contests: ContestView[];
}
