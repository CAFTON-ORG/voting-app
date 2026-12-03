import { describe, expect, it } from "vitest";

import { DEFAULT_SITE, parseSite, siteSchema, visibleSections } from "./site";

describe("website settings", () => {
  it("reads an old row with only the first fields, filling the rest from the defaults", () => {
    const site = parseSite({ theme: "petrol", headline: "Hello", about: "", email: "", website: "", showPast: false });
    expect(site).toMatchObject({
      theme: "petrol",
      headline: "Hello",
      showPast: false,
      faq: [],
      buttonShape: "rounded",
    });
    expect(site.sections).toEqual(DEFAULT_SITE.sections);
  });

  it("drops a damaged field instead of breaking the page", () => {
    const site = parseSite({ facebook: "javascript:alert(1)", buttonShape: "blob", faq: "nope" });
    expect(site.facebook).toBe("");
    expect(site.buttonShape).toBe("rounded");
    expect(site.faq).toEqual([]);
  });

  it("refuses a question without an answer, a script link and letters in a phone number", () => {
    const base = { ...DEFAULT_SITE };
    expect(siteSchema.safeParse({ ...base, faq: [{ q: "When?", a: "" }] }).success).toBe(false);
    expect(siteSchema.safeParse({ ...base, instagram: "javascript:alert(1)" }).success).toBe(false);
    expect(siteSchema.safeParse({ ...base, phone: "call me" }).success).toBe(false);
    expect(siteSchema.safeParse({ ...base, phone: "+63 (2) 8123-4567" }).success).toBe(true);
  });

  it("shows visitors only filled sections, and the owner every section that is on", () => {
    const empty = { ...DEFAULT_SITE };
    expect(visibleSections(empty, false)).toMatchObject({ howItWorks: true, about: false, faq: false, contact: false });
    expect(visibleSections(empty, true)).toMatchObject({ howItWorks: true, about: true, faq: true, contact: true });
    const off = { ...DEFAULT_SITE, about: "Us", sections: { ...DEFAULT_SITE.sections, about: false } };
    expect(visibleSections(off, true).about).toBe(false);
    expect(visibleSections({ ...DEFAULT_SITE, phone: "123" }, false).contact).toBe(true);
  });
});
