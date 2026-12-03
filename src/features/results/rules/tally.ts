import type { Method } from "@/features/events/types/core";

export interface TallyOption {
  id: string;
  name: string;
  withdrawn: boolean;
}

export interface TallySelection {
  ballotId: string;
  optionId: string | null;
  rank: number | null;
  score: number | null;
}

export interface OptionResult {
  id: string;
  name: string;
  withdrawn: boolean;
  /** Votes (counting methods), first preferences (ranked) or number of ratings (score). */
  votes: number;
  /** Share of the ballots that answered this contest, 0 to 100, one decimal. */
  share: number;
  /** Average rating, score contests only. */
  average: number | null;
  winner: boolean;
}

export interface Round {
  /** Option id → ballots counted for it in this round. */
  counts: Record<string, number>;
  eliminated: string[];
  /** Ballots with no choice still standing. */
  exhausted: number;
}

export interface ContestResult {
  options: OptionResult[];
  /** Ballots that answered this contest with a choice. */
  answered: number;
  abstained: number;
  /** True when more options tie for the last winning place than there are places left. */
  tie: boolean;
  rounds: Round[];
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

/**
 * The top `seats` of a scored list. Options level on the last place that do not all fit are reported as a tie and
 * none of them is declared: breaking a tie is the organizer's rule, never this program's guess.
 */
export function pickWinners(
  scored: { id: string; value: number }[],
  seats: number,
): { winners: Set<string>; tie: boolean } {
  const ranked = scored.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const winners = new Set<string>();
  for (let i = 0; i < ranked.length && winners.size < seats;) {
    const level = ranked.filter((s) => s.value === ranked[i].value);
    if (winners.size + level.length > seats) return { winners, tie: true };
    for (const s of level) winners.add(s.id);
    i += level.length;
  }
  return { winners, tie: false };
}

/**
 * Instant runoff. Each round counts every ballot for its best-ranked option still standing. An option with more than
 * half of those wins; otherwise the lowest is eliminated (all of the lowest, when they are level). If everything
 * left is level, it is a tie.
 */
export function instantRunoff(
  ballots: string[][],
  optionIds: string[],
): { winner: string | null; tie: boolean; rounds: Round[] } {
  let standing = new Set(optionIds);
  const rounds: Round[] = [];
  while (standing.size > 0) {
    const counts: Record<string, number> = Object.fromEntries([...standing].map((id) => [id, 0]));
    let exhausted = 0;
    for (const ballot of ballots) {
      const choice = ballot.find((id) => standing.has(id));
      if (choice) counts[choice] += 1;
      else exhausted += 1;
    }
    const active = ballots.length - exhausted;
    const round: Round = { counts, eliminated: [], exhausted };
    rounds.push(round);
    if (active === 0) return { winner: null, tie: false, rounds };
    const leader = [...standing].find((id) => counts[id] * 2 > active);
    if (leader) return { winner: leader, tie: false, rounds };
    const lowest = Math.min(...[...standing].map((id) => counts[id]));
    const out = [...standing].filter((id) => counts[id] === lowest);
    if (out.length === standing.size) return { winner: null, tie: true, rounds };
    round.eliminated = out;
    standing = new Set([...standing].filter((id) => !out.includes(id)));
  }
  return { winner: null, tie: false, rounds };
}

/** The result of one contest from its ballots. Withdrawn options keep their count but cannot win. */
export function tallyContest(
  contest: { method: Method; maxChoices: number },
  options: TallyOption[],
  selections: TallySelection[],
): ContestResult {
  const abstained = new Set(selections.filter((s) => s.optionId === null).map((s) => s.ballotId)).size;
  const picks = selections.filter((s): s is TallySelection & { optionId: string } => s.optionId !== null);
  const answered = new Set(picks.map((s) => s.ballotId)).size;
  const standing = options.filter((o) => !o.withdrawn);
  const votes = new Map<string, number>(options.map((o) => [o.id, 0]));
  const average = new Map<string, number>();
  let rounds: Round[] = [];
  let winners: Set<string>;
  let tie = false;

  if (contest.method === "ranked") {
    const byBallot = new Map<string, { optionId: string; rank: number }[]>();
    for (const s of picks) {
      const list = byBallot.get(s.ballotId) ?? [];
      list.push({ optionId: s.optionId, rank: s.rank ?? Number.MAX_SAFE_INTEGER });
      byBallot.set(s.ballotId, list);
    }
    const orders = [...byBallot.values()].map((list) => list.sort((a, b) => a.rank - b.rank).map((x) => x.optionId));
    // A withdrawn option takes no part, so each ballot passes to its next choice.
    const outcome = instantRunoff(
      orders,
      standing.map((o) => o.id),
    );
    rounds = outcome.rounds;
    tie = outcome.tie;
    winners = new Set(outcome.winner ? [outcome.winner] : []);
    for (const [id, count] of Object.entries(rounds[0]?.counts ?? {})) votes.set(id, count);
  } else {
    const totals = new Map<string, number>();
    for (const s of picks) {
      votes.set(s.optionId, (votes.get(s.optionId) ?? 0) + 1);
      totals.set(s.optionId, (totals.get(s.optionId) ?? 0) + (s.score ?? 0));
    }
    if (contest.method === "score")
      for (const [id, total] of totals) average.set(id, Math.round((total / votes.get(id)!) * 100) / 100);
    const seats = contest.method === "multiple" ? contest.maxChoices : 1;
    ({ winners, tie } = pickWinners(
      standing.map((o) => ({
        id: o.id,
        value: contest.method === "score" ? (average.get(o.id) ?? 0) : (votes.get(o.id) ?? 0),
      })),
      seats,
    ));
  }

  const results = options.map((o) => ({
    id: o.id,
    name: o.name,
    withdrawn: o.withdrawn,
    votes: votes.get(o.id) ?? 0,
    share: percent(votes.get(o.id) ?? 0, answered),
    average: contest.method === "score" ? (average.get(o.id) ?? 0) : null,
    winner: winners.has(o.id),
  }));
  results.sort(
    (a, b) =>
      Number(b.winner) - Number(a.winner) ||
      (b.average ?? 0) - (a.average ?? 0) ||
      b.votes - a.votes ||
      a.name.localeCompare(b.name),
  );
  return { options: results, answered, abstained, tie, rounds };
}
