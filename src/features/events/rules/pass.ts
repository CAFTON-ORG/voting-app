import { PASS_RULES, type PassRule } from "../types/core";

export const PASS_RULE_INFO: Record<PassRule, { label: string; hint: string }> = {
  none: { label: "No threshold", hint: "The count is shown. Nothing is declared passed or lost." },
  majority: { label: "Simple majority", hint: "Passes with more Yes than No votes." },
  two_thirds: { label: "Two thirds", hint: "Passes when at least 2 of every 3 Yes or No votes are Yes." },
  three_quarters: { label: "Three quarters", hint: "Passes when at least 3 of every 4 Yes or No votes are Yes." },
};

export const isPassRule = (value: string): value is PassRule => (PASS_RULES as readonly string[]).includes(value);

/**
 * Whether the votes meet the threshold. Abstentions are not counted on either side. With no Yes or No vote at all,
 * nothing passes. Whole numbers throughout, so two thirds of 3 is exactly 2.
 */
export function meetsThreshold(rule: Exclude<PassRule, "none">, yes: number, no: number): boolean {
  const total = yes + no;
  if (total === 0) return false;
  if (rule === "majority") return yes > no;
  if (rule === "two_thirds") return yes * 3 >= total * 2;
  return yes * 4 >= total * 3;
}

export interface Quorum {
  needed: number;
  cast: number;
  met: boolean;
}

export const quorumOf = (needed: number | null, cast: number): Quorum | null =>
  needed === null ? null : { needed, cast, met: cast >= needed };

export type MotionOutcome = "carried" | "not_carried" | "no_quorum";

export interface Motion {
  rule: Exclude<PassRule, "none">;
  /** The name of the answer that has to win: the first choice on the question. */
  forName: string;
  yes: number;
  no: number;
  outcome: MotionOutcome;
}

/** A motion's result. A missed quorum comes first: without it the count decides nothing. */
export function decideMotion(
  rule: Exclude<PassRule, "none">,
  forName: string,
  yes: number,
  no: number,
  quorum: Quorum | null,
): Motion {
  const outcome: MotionOutcome =
    quorum && !quorum.met ? "no_quorum" : meetsThreshold(rule, yes, no) ? "carried" : "not_carried";
  return { rule, forName, yes, no, outcome };
}

export const MOTION_LABEL: Record<MotionOutcome, string> = {
  carried: "Carried",
  not_carried: "Not carried",
  no_quorum: "No quorum",
};
