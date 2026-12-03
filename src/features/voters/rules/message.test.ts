import { describe, expect, it } from "vitest";

import { voterMessage } from "./message";

const base = {
  organizationName: "Club",
  eventName: "Board 2027",
  voterName: "Maria",
  email: "maria@club.org",
  link: "https://example.com/vote/board",
  open: true,
  opens: null,
  closes: "Mar 2, 2027, 5:00 PM",
};

describe("voter messages", () => {
  it("names the event, the closing time and the link", () => {
    const { subject, text } = voterMessage({ ...base, kind: "invite" });
    expect(subject).toBe("Your vote in Board 2027");
    expect(text).toContain("Voting is open until Mar 2, 2027, 5:00 PM.");
    expect(text).toContain("Open your ballot: https://example.com/vote/board");
    expect(text).toContain("maria@club.org");
  });

  it("says when voting will open if it has not yet", () => {
    const { text } = voterMessage({ ...base, kind: "invite", open: false, opens: "Mar 1, 2027, 8:00 AM" });
    expect(text).toContain("Voting opens Mar 1, 2027, 8:00 AM and closes Mar 2, 2027, 5:00 PM.");
  });

  it("words a reminder as one", () => {
    const { subject, text } = voterMessage({ ...base, kind: "reminder", voterName: "" });
    expect(subject).toBe("Reminder: vote in Board 2027");
    expect(text).toMatch(/^Hello,/);
    expect(text).toContain("you have not voted yet");
  });
});
