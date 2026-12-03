import { describe, expect, it } from "vitest";

import { instantRunoff, pickWinners, tallyContest, type TallySelection } from "./tally";

const options = ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase(), withdrawn: false }));
const pick = (ballotId: string, optionId: string | null, extra: Partial<TallySelection> = {}): TallySelection => ({
  ballotId,
  optionId,
  rank: null,
  score: null,
  ...extra,
});

describe("pickWinners", () => {
  it("fills the seats from the top and reports a tie for the last seat", () => {
    const scored = [
      { id: "a", value: 5 },
      { id: "b", value: 3 },
      { id: "c", value: 3 },
    ];
    expect(pickWinners(scored, 1)).toEqual({ winners: new Set(["a"]), tie: false });
    expect(pickWinners(scored, 2)).toEqual({ winners: new Set(["a"]), tie: true });
    expect(pickWinners(scored, 3)).toEqual({ winners: new Set(["a", "b", "c"]), tie: false });
  });

  it("declares nobody when nobody has a vote", () => {
    expect(pickWinners([{ id: "a", value: 0 }], 1)).toEqual({ winners: new Set(), tie: false });
  });
});

describe("instantRunoff", () => {
  it("passes ballots on until one choice has a majority", () => {
    const ballots = [["a", "c"], ["a"], ["b", "c"], ["b"], ["c", "b"]];
    const result = instantRunoff(ballots, ["a", "b", "c"]);
    expect(result.rounds[0].eliminated).toEqual(["c"]);
    expect(result.winner).toBe("b");
    expect(result.rounds.at(-1)!.counts).toEqual({ a: 2, b: 3 });
  });

  it("calls it a tie when everything left is level", () => {
    expect(instantRunoff([["a"], ["b"]], ["a", "b"])).toMatchObject({ winner: null, tie: true });
  });
});

describe("tallyContest", () => {
  it("counts votes and abstentions, and never lets a withdrawn choice win", () => {
    const result = tallyContest(
      { method: "single", maxChoices: 1 },
      [options[0], { ...options[1], withdrawn: true }, options[2]],
      [pick("1", "b"), pick("2", "b"), pick("3", "a"), pick("4", null)],
    );
    expect(result).toMatchObject({ answered: 3, abstained: 1, tie: false });
    expect(result.options[0]).toMatchObject({ id: "a", winner: true });
    expect(result.options.find((o) => o.id === "b")).toMatchObject({ votes: 2, winner: false, withdrawn: true });
  });

  it("averages scores", () => {
    const result = tallyContest({ method: "score", maxChoices: 100 }, options, [
      pick("1", "a", { score: 5 }),
      pick("2", "a", { score: 2 }),
      pick("1", "b", { score: 4 }),
    ]);
    expect(result.options[0]).toMatchObject({ id: "b", average: 4, winner: true });
    expect(result.options[1]).toMatchObject({ id: "a", average: 3.5 });
  });
});
