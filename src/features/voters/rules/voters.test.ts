import { describe, expect, it } from "vitest";

import { formatCode, isCodeShape, makeCode, normalizeCode } from "./codes";
import { parseVoters } from "./import";

describe("codes", () => {
  it("formats and reads back what a person typed", () => {
    expect(formatCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
    expect(normalizeCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
    expect(isCodeShape("ABCDEFGHJK", 10)).toBe(true);
    expect(isCodeShape("ABCDEFGHJ0", 10)).toBe(false);
  });

  it("skips bytes that would favour some letters", () => {
    const bytes = [255, 0, 1];
    expect(makeCode(2, () => bytes.shift()!)).toBe("AB");
  });
});

describe("parseVoters", () => {
  it("reads names, emails and groups, skipping a heading and repeats", () => {
    const text = 'Name,Email,Group\n"Santos, Maria",Maria@School.edu,BSIT 3\nmaria@school.edu\njuan@school.edu';
    expect(parseVoters(text, true)).toEqual({
      rows: [
        { name: "Santos, Maria", email: "maria@school.edu", group: "BSIT 3" },
        { name: "", email: "juan@school.edu", group: "" },
      ],
      problems: [],
    });
  });

  it("asks for an email only when the event needs one", () => {
    expect(parseVoters("Juan", true).problems).toHaveLength(1);
    expect(parseVoters("Juan", false).rows).toEqual([{ name: "Juan", email: null, group: "" }]);
  });
});
