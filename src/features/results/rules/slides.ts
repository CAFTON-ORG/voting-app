/** What a results announcement shows, one screen at a time. */

export interface AnnouncedChoice {
  id: string;
  name: string;
  /** "12 votes · 70.6%", or an average for a scored question. */
  line: string;
  imagePath: string | null;
}

export type Slide =
  | { kind: "title"; ballots: number }
  /** The question alone, so the room hears it before the answer. */
  | { kind: "question"; number: number; of: number; title: string }
  | {
      kind: "answer";
      number: number;
      of: number;
      title: string;
      /** "Carried", "Winner", "Tie": the announcement in a word. */
      verdict: string;
      winners: AnnouncedChoice[];
    }
  | { kind: "end"; lines: { title: string; answer: string }[] };

export interface AnnouncedContest {
  title: string;
  method: string;
  images: Record<string, string | null>;
  result: {
    tie: boolean;
    options: { id: string; name: string; votes: number; share: number; average: number | null; winner: boolean }[];
  };
  motion: { outcome: "carried" | "not_carried" | "no_quorum"; yes: number; no: number; forName: string } | null;
}

const MOTION_WORD = { carried: "Carried", not_carried: "Not carried", no_quorum: "No quorum" } as const;

const lineOf = (method: string, option: AnnouncedContest["result"]["options"][number]) => {
  if (method === "score")
    return `${(option.average ?? 0).toFixed(2)} average from ${option.votes} rating${option.votes === 1 ? "" : "s"}`;
  const noun = method === "ranked" ? "first choice" : "vote";
  return `${option.votes} ${noun}${option.votes === 1 ? "" : "s"} · ${option.share}%`;
};

function answerOf(contest: AnnouncedContest): { verdict: string; winners: AnnouncedChoice[]; summary: string } {
  const { motion, result } = contest;
  // A motion is announced by its verdict; no choice is crowned.
  if (motion) {
    const verdict = MOTION_WORD[motion.outcome];
    return { verdict, winners: [], summary: `${verdict}: ${motion.yes} for, ${motion.no} against` };
  }
  const winners = result.options
    .filter((option) => option.winner)
    .map((option) => ({
      id: option.id,
      name: option.name,
      line: lineOf(contest.method, option),
      imagePath: contest.images[option.id] ?? null,
    }));
  const names = winners.map((winner) => winner.name).join(", ");
  if (result.tie)
    return {
      verdict: winners.length > 0 ? "Elected, with a tie for the last place" : "Tie",
      winners,
      summary: names ? `${names}, and a tie` : "Tie",
    };
  if (winners.length === 0) return { verdict: "No winner", winners, summary: "No winner" };
  return { verdict: winners.length > 1 ? "Winners" : "Winner", winners, summary: names };
}

/** A title, then each question followed by its answer, then everything on one screen. */
export function buildSlides(results: { ballots: number; contests: AnnouncedContest[] }): Slide[] {
  const of = results.contests.length;
  const answers = results.contests.map((contest) => ({ contest, ...answerOf(contest) }));
  return [
    { kind: "title", ballots: results.ballots },
    ...answers.flatMap(({ contest, verdict, winners }, index): Slide[] => [
      { kind: "question", number: index + 1, of, title: contest.title },
      { kind: "answer", number: index + 1, of, title: contest.title, verdict, winners },
    ]),
    { kind: "end", lines: answers.map(({ contest, summary }) => ({ title: contest.title, answer: summary })) },
  ];
}
