import type { AccessMode, Method, ResultsVisibility } from "../types/core";

export const METHOD_INFO: Record<Method, { label: string; hint: string }> = {
  single: { label: "Pick one", hint: "Each voter chooses one. The most votes wins." },
  multiple: { label: "Pick several", hint: "Each voter chooses up to a set number, for boards and committees." },
  yes_no: { label: "Yes or no", hint: "For a resolution, a motion or an approval." },
  ranked: {
    label: "Ranked choice",
    hint: "Voters put choices in order. The last placed drop out until one has a majority.",
  },
  score: { label: "Score", hint: "Voters rate each choice. The highest average wins." },
};

export const ACCESS_INFO: Record<AccessMode, { label: string; hint: string }> = {
  account: { label: "Anyone with a Google account", hint: "One ballot per account. Best for open polls." },
  domain: { label: "Email domain", hint: "Only accounts at your school or company address." },
  list: { label: "Voter list", hint: "Only the email addresses you add." },
  code: { label: "Access codes", hint: "Each voter gets a one-time code. No account needed." },
};

export const RESULTS_INFO: Record<ResultsVisibility, { label: string; hint: string }> = {
  private: { label: "Only your team", hint: "Nothing is published." },
  voters: {
    label: "People who voted",
    hint: "Shown after results are finalized to someone who signs in as a voter, or who enters their receipt.",
  },
  public: { label: "Everyone", hint: "Shown on the event's public page after results are finalized." },
};

/** The two answers a yes-or-no contest always has. */
export const YES_NO_OPTIONS = ["Yes", "No"] as const;

/** Methods that are part of every plan. The others need a paid plan. */
export const FREE_METHODS: readonly Method[] = ["single", "multiple", "yes_no"];
export const isAdvancedMethod = (method: Method) => !FREE_METHODS.includes(method);

/** How many standing options a contest needs before voting can open. */
export function minimumOptions(contest: { method: Method; minChoices: number }): number {
  const base = contest.method === "single" || contest.method === "multiple" ? 1 : 2;
  return Math.max(base, contest.minChoices);
}

/** The instruction printed above a contest on the ballot. */
export function instruction(contest: {
  method: Method;
  minChoices: number;
  maxChoices: number;
  maxScore: number;
}): string {
  const { method, minChoices: min, maxChoices: max, maxScore } = contest;
  switch (method) {
    case "single":
      return "Choose one.";
    case "yes_no":
      return "Choose Yes or No.";
    case "multiple":
      if (min === max) return `Choose ${max}.`;
      return min > 1 ? `Choose ${min} to ${max}.` : `Choose up to ${max}.`;
    case "ranked":
      return min > 1 ? `Rank at least ${min}, best first.` : "Rank your choices, best first.";
    case "score":
      return `Rate ${min > 1 ? `at least ${min}` : "the choices"} from 1 to ${maxScore}.`;
  }
}
