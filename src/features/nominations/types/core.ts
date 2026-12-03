export const NOMINATION_STATUSES = ["pending", "accepted", "declined"] as const;
export type NominationStatus = (typeof NOMINATION_STATUSES)[number];

/** One nomination as the organizer reviews it. */
export interface NominationRow {
  id: string;
  contestId: string;
  question: string;
  name: string;
  subtitle: string;
  statement: string;
  /** Null once personal details have been erased. */
  filedBy: string | null;
  status: NominationStatus;
  /** Accepted, and its choice is still on the ballot. */
  onBallot: boolean;
  createdAt: Date;
}

/** One of a visitor's own nominations, and where it stands. */
export interface OwnNomination {
  id: string;
  question: string;
  name: string;
  status: NominationStatus;
}
