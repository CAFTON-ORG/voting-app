import { z } from "zod";

import type { ContestView } from "@/features/events/types/core";

/** One entry on a submitted ballot. `optionId` null means "abstain". */
export const selectionSchema = z.object({
  contestId: z.uuid(),
  optionId: z.uuid().nullable(),
  rank: z.number().int().min(1).max(200).optional(),
  score: z.number().int().min(1).max(10).optional(),
});

export type Selection = z.infer<typeof selectionSchema>;

export const submissionSchema = z.object({
  selections: z.array(selectionSchema).min(1).max(1000),
  code: z.string().max(40).optional(),
});

/** What the voter has chosen for one contest, as the form holds it. */
export interface Answer {
  abstain: boolean;
  /** Chosen options; for ranked contests, best first. */
  picked: string[];
  /** Option id → score, for score contests. */
  scores: Record<string, number>;
}

export const emptyAnswer = (): Answer => ({ abstain: false, picked: [], scores: {} });

type Contest = Pick<
  ContestView,
  "id" | "method" | "minChoices" | "maxChoices" | "maxScore" | "allowAbstain" | "options"
>;

/**
 * What is wrong with one answer, in words for the voter, or null. The database applies the same rules when the
 * ballot is cast; this is so the voter hears about it before submitting.
 */
export function problemWith(contest: Contest, answer: Answer): string | null {
  if (answer.abstain) return contest.allowAbstain ? null : "Abstaining is not allowed here.";
  const standing = new Set(contest.options.filter((o) => !o.withdrawn).map((o) => o.id));
  const chosen = contest.method === "score" ? Object.keys(answer.scores) : answer.picked;
  if (new Set(chosen).size !== chosen.length || chosen.some((id) => !standing.has(id)))
    return "One of your choices is no longer on the ballot.";
  if (chosen.length < contest.minChoices) {
    if (contest.method === "ranked") return `Rank at least ${contest.minChoices}.`;
    if (contest.method === "score") return `Rate at least ${contest.minChoices}.`;
    return contest.minChoices > 1 ? `Choose at least ${contest.minChoices}.` : "Make a choice.";
  }
  if (contest.method !== "score" && chosen.length > contest.maxChoices)
    return `Choose no more than ${contest.maxChoices}.`;
  if (contest.method === "score" && Object.values(answer.scores).some((s) => s < 1 || s > contest.maxScore))
    return `Scores go from 1 to ${contest.maxScore}.`;
  return null;
}

/** The answers as the entries the database expects. */
export function toSelections(contests: Contest[], answers: Record<string, Answer>): Selection[] {
  return contests.flatMap((contest): Selection[] => {
    const answer = answers[contest.id] ?? emptyAnswer();
    if (answer.abstain) return [{ contestId: contest.id, optionId: null }];
    if (contest.method === "score")
      return Object.entries(answer.scores).map(([optionId, score]) => ({ contestId: contest.id, optionId, score }));
    return answer.picked.map((optionId, index) => ({
      contestId: contest.id,
      optionId,
      ...(contest.method === "ranked" ? { rank: index + 1 } : {}),
    }));
  });
}

export const CAST_OUTCOMES = [
  "ok",
  "not_found",
  "not_open",
  "sign_in",
  "not_eligible",
  "already_voted",
  "full",
  "invalid_ballot",
] as const;
export type CastOutcome = (typeof CAST_OUTCOMES)[number];

/** Words a voter should see for each answer from the database. */
export const OUTCOME_MESSAGE: Record<Exclude<CastOutcome, "ok">, string> = {
  not_found: "This event could not be found.",
  not_open: "Voting is not open right now.",
  sign_in: "Sign in to vote.",
  not_eligible: "You are not on the list of people who can vote in this event.",
  already_voted: "A ballot has already been cast with this account or code.",
  full: "This vote has reached the number of ballots it can accept. Please tell the organizer.",
  invalid_ballot: "Part of your ballot is no longer valid. Review your choices and try again.",
};
