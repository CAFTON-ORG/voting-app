import type { AccessMode, EventState } from "@/features/events/types/core";

/** The same numbers the database holds to (file_nomination). */
export const NOMINATION_LIMITS = { name: 160, subtitle: 120, statement: 2000, perPerson: 5 } as const;

export const FILE_OUTCOMES = [
  "ok",
  "not_found",
  "closed",
  "sign_in",
  "not_eligible",
  "invalid",
  "duplicate",
  "limit",
  "full",
] as const;
export type FileOutcome = (typeof FILE_OUTCOMES)[number];

/** Words a person should see for each answer from the database. */
export const FILE_MESSAGE: Record<Exclude<FileOutcome, "ok">, string> = {
  not_found: "This event could not be found.",
  closed: "Nominations are closed.",
  sign_in: "Sign in to nominate someone.",
  not_eligible: "Only people who can vote in this event may nominate.",
  invalid: "Check the question and the name, then try again.",
  duplicate: "You have already nominated that name for this question.",
  limit: `You have filed ${NOMINATION_LIMITS.perPerson} nominations, which is the most one person may file.`,
  full: "This event cannot take more nominations. Please tell the organizer.",
};

export type NominationStanding =
  /** Taking names now. */
  | "open"
  /** Switched on, but the closing time has passed. */
  | "ended"
  /** Not switched on. */
  | "off"
  /** Voting is scheduled or has begun, so the ballot is being fixed or is fixed. */
  | "past"
  /** Access codes belong to no account, so nobody could be checked. */
  | "unavailable";

/** Where an event stands with nominations. Pure; the database applies the same rules when one is filed. */
export function nominationStanding(
  event: { state: EventState; access: AccessMode; nominationsOpen: boolean; nominationsCloseAt: Date | null },
  now: Date = new Date(),
): NominationStanding {
  if (event.state !== "draft") return "past";
  if (event.access === "code") return "unavailable";
  if (!event.nominationsOpen) return "off";
  return event.nominationsCloseAt && event.nominationsCloseAt <= now ? "ended" : "open";
}

/** Questions a name can be put forward for: a Yes or No question has its two answers already. */
export const nominable = <T extends { method: string }>(contests: T[]) => contests.filter((c) => c.method !== "yes_no");
