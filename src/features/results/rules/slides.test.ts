import { describe, expect, it } from "vitest";

import { buildSlides, type AnnouncedContest } from "./slides";

const option = (id: string, votes: number, winner = false) => ({
  id,
  name: id.toUpperCase(),
  votes,
  share: votes * 10,
  average: null,
  winner,
});

const contest = (over: Partial<AnnouncedContest> = {}): AnnouncedContest => ({
  title: "President",
  method: "single",
  images: { ana: "photos/ana.webp" },
  result: { tie: false, options: [option("ana", 7, true), option("ben", 3)] },
  motion: null,
  ...over,
});

describe("buildSlides", () => {
  it("asks each question before answering it, and ends with all answers", () => {
    const slides = buildSlides({ ballots: 10, contests: [contest(), contest({ title: "Treasurer" })] });
    expect(slides.map((s) => s.kind)).toEqual(["title", "question", "answer", "question", "answer", "end"]);
    expect(slides[2]).toMatchObject({
      verdict: "Winner",
      winners: [{ name: "ANA", line: "7 votes · 70%", imagePath: "photos/ana.webp" }],
    });
    expect(slides.at(-1)).toMatchObject({ lines: [{ title: "President", answer: "ANA" }, { answer: "ANA" }] });
  });

  it("says tie, no winner, and a motion's verdict in words", () => {
    const verdictOf = (c: AnnouncedContest) => buildSlides({ ballots: 1, contests: [c] })[2];
    expect(verdictOf(contest({ result: { tie: true, options: [option("ana", 5), option("ben", 5)] } }))).toMatchObject({
      verdict: "Tie",
      winners: [],
    });
    expect(verdictOf(contest({ result: { tie: false, options: [option("ana", 0)] } }))).toMatchObject({
      verdict: "No winner",
    });
    expect(verdictOf(contest({ motion: { outcome: "not_carried", yes: 2, no: 8, forName: "Yes" } }))).toMatchObject({
      verdict: "Not carried",
      winners: [],
    });
  });
});
