import type { AccessMode, ContestView } from "../types/core";
import { minimumOptions } from "./methods";

export interface ReadinessItem {
  key: "ballot" | "options" | "voters" | "window";
  label: string;
  done: boolean;
  /** Where on the event to fix it. */
  tab: "ballot" | "voters" | "settings";
}

/** What an event still needs before voting can open. Pure: computed from what the page already loaded. */
export function readiness(event: {
  contests: Pick<ContestView, "method" | "minChoices" | "options">[];
  access: AccessMode;
  /** Listed voters who can vote: with an email address for a voter list, with a code for access codes. */
  voterCount: number;
  closesAt: Date | null;
}): { items: ReadinessItem[]; ready: boolean } {
  const hasContest = event.contests.length > 0;
  const needsList = event.access === "list" || event.access === "code";
  const items: ReadinessItem[] = [
    { key: "ballot", label: "Add at least one question to the ballot", done: hasContest, tab: "ballot" },
    {
      key: "options",
      label: "Give every question enough choices",
      done:
        hasContest && event.contests.every((c) => c.options.filter((o) => !o.withdrawn).length >= minimumOptions(c)),
      tab: "ballot",
    },
    ...(needsList
      ? [
          {
            key: "voters" as const,
            label: event.access === "code" ? "Add voters and make their codes" : "Add voters with email addresses",
            done: event.voterCount > 0,
            tab: "voters" as const,
          },
        ]
      : []),
    { key: "window", label: "Set when voting closes", done: event.closesAt !== null, tab: "settings" },
  ];
  // A closing time is strongly advised, but an organizer may open voting and close it by hand.
  return { items, ready: items.filter((item) => item.key !== "window").every((item) => item.done) };
}

/** Something an organizer should see before opening voting. Nothing here stops them. */
export interface OpeningNote {
  tone: "info" | "warning";
  text: string;
}

/** Below this many voters the totals can show how people voted. */
export const SMALL_ELECTORATE = 5;

const count = (n: number, noun: string) => `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`;

/** An event's voter figures as the checks want them: those who can vote, and those listed who cannot. */
export const voterFacts = (event: { voterCount: number; usableVoters: number }) => ({
  voterCount: event.usableVoters,
  unusableVoters: event.voterCount - event.usableVoters,
});

/** Who will be able to vote, and the risks worth a second look. Pure. */
export function openingNotes(event: {
  access: AccessMode;
  allowedDomains: string[];
  voterCount: number;
  /** Listed voters who lack what this kind of access needs, so cannot vote. */
  unusableVoters?: number;
  /** The plan's ballots-per-event limit, or null for none. */
  voterLimit: number | null;
  closesAt: Date | null;
  quorum: number | null;
  /** Nominations nobody has decided on yet. */
  pendingNominations?: number;
}): OpeningNote[] {
  const notes: OpeningNote[] = [];
  const listed = event.access === "list" || event.access === "code";
  if (event.access === "account")
    notes.push({ tone: "warning", text: "Anyone with a Google account can vote, not only your own people." });
  else if (event.access === "domain")
    notes.push({
      tone: "info",
      text: `Only Google accounts at ${event.allowedDomains.map((d) => `@${d}`).join(" or ")} can vote.`,
    });
  else if (event.voterCount > 0)
    notes.push({
      tone: "info",
      text:
        event.access === "code"
          ? `${count(event.voterCount, "access code")} can be used, once each.`
          : event.voterCount === 1
            ? "1 person on the voter list can vote."
            : `${event.voterCount.toLocaleString("en-US")} people on the voter list can vote.`,
    });
  if (listed && event.voterCount > 0 && event.voterCount < SMALL_ELECTORATE)
    notes.push({
      tone: "warning",
      text: `With fewer than ${SMALL_ELECTORATE} voters, the totals can reveal how people voted.`,
    });
  const unusable = event.unusableVoters ?? 0;
  if (listed && unusable > 0)
    notes.push({
      tone: "warning",
      text:
        event.access === "code"
          ? `${count(unusable, "listed voter")} without a code cannot vote. Use “Replace unused codes” on the Voters tab.`
          : `${count(unusable, "listed voter")} without an email address cannot vote. Add their addresses on the Voters tab.`,
    });
  if (!listed && event.voterLimit !== null)
    notes.push({ tone: "info", text: `Your plan accepts up to ${count(event.voterLimit, "ballot")} in this event.` });
  if (event.quorum !== null) {
    if (listed && event.voterCount > 0 && event.quorum > event.voterCount)
      notes.push({
        tone: "warning",
        text: `The quorum of ${event.quorum} is more than the ${event.voterCount} voters listed, so it cannot be met.`,
      });
    else notes.push({ tone: "info", text: `Quorum: ${count(event.quorum, "ballot")} needed for any motion to pass.` });
  }
  const waiting = event.pendingNominations ?? 0;
  if (waiting > 0)
    notes.push({
      tone: "warning",
      text: `${count(waiting, "nomination")} still waiting. Anyone not accepted will not be on the ballot.`,
    });
  if (!event.closesAt)
    notes.push({ tone: "warning", text: "No closing time: voting stays open until someone closes it." });
  return notes;
}

/** What the editor says about one question: how many choices stand, how many are missing, and photos still to add. */
export function questionStatus(
  contest: Pick<ContestView, "method" | "minChoices" | "options">,
  layout: "cards" | "list",
): { choices: number; short: number; withoutPhoto: number } {
  const standing = contest.options.filter((o) => !o.withdrawn);
  return {
    choices: standing.length,
    short: Math.max(0, minimumOptions(contest) - standing.length),
    // Only photo cards of people or entries have a gap where a picture belongs.
    withoutPhoto: layout === "cards" && contest.method !== "yes_no" ? standing.filter((o) => !o.imagePath).length : 0,
  };
}
