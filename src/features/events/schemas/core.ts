import { z } from "zod";

import { isTemplateId } from "../rules/templates";
import { ACCESS_MODES, METHODS, PASS_RULES, RESULTS_VISIBILITY } from "../types/core";

const name = z.string().trim().min(2, "Enter a name.").max(120, "Keep it under 120 characters.");

export const createEventSchema = z.object({
  name,
  template: z.string().refine(isTemplateId, "Pick a starting point."),
});

const DOMAIN = /^(?=.{3,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/** "@school.edu, staff.school.edu" → ["school.edu", "staff.school.edu"]. */
export const parseDomains = (value: string) => [
  ...new Set(
    value
      .split(/[\s,;]+/)
      .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
      .filter(Boolean),
  ),
];

export const detailsSchema = z
  .object({
    name,
    summary: z.string().trim().max(200, "Keep it under 200 characters."),
    description: z.string().trim().max(4000, "Keep it under 4,000 characters."),
    resultsVisibility: z.enum(RESULTS_VISIBILITY),
    showTurnout: z.boolean(),
  })
  .strict();

export const eligibilitySchema = z
  .object({
    access: z.enum(ACCESS_MODES),
    allowedDomains: z.string().max(2000).transform(parseDomains),
    /** Left empty for no quorum. */
    quorum: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || (/^\d{1,7}$/.test(v) && Number(v) >= 1 && Number(v) <= 1_000_000), {
        message: "Enter a whole number of ballots, or leave it empty.",
      })
      .transform((v) => (v === "" ? null : Number(v))),
  })
  .superRefine((value, ctx) => {
    if (value.access !== "domain") return;
    if (value.allowedDomains.length === 0)
      ctx.addIssue({ code: "custom", path: ["allowedDomains"], message: "Add at least one email domain." });
    else if (value.allowedDomains.length > 20)
      ctx.addIssue({ code: "custom", path: ["allowedDomains"], message: "Use at most 20 domains." });
    else if (value.allowedDomains.some((d) => !DOMAIN.test(d)))
      ctx.addIssue({ code: "custom", path: ["allowedDomains"], message: "Write domains like school.edu." });
  });

/** A date and time as a datetime-local input sends it. */
export const moment = z.iso.datetime({ offset: true, local: true });

export const scheduleSchema = z.object({
  /** Wall-clock time in the organization's time zone, as typed: 2027-03-01T08:00 */
  opensAt: moment,
  closesAt: moment,
});

export const contestSchema = z
  .object({
    title: z.string().trim().min(1, "Enter the question or position.").max(160, "Keep it under 160 characters."),
    description: z.string().trim().max(1000),
    method: z.enum(METHODS),
    minChoices: z.coerce.number().int().min(1).max(100),
    maxChoices: z.coerce.number().int().min(1).max(100),
    maxScore: z.coerce.number().int().min(2).max(10),
    allowAbstain: z.boolean(),
    passRule: z.enum(PASS_RULES).default("none"),
  })
  .transform((input) => {
    // Only a motion can carry a threshold; changing the kind of question drops it.
    const value = input.method === "yes_no" ? input : { ...input, passRule: "none" as const };
    if (value.method === "single" || value.method === "yes_no") return { ...value, minChoices: 1, maxChoices: 1 };
    // Ranked and score ballots may use every choice.
    if (value.method === "ranked" || value.method === "score") return { ...value, maxChoices: 100 };
    return { ...value, maxChoices: Math.max(value.minChoices, value.maxChoices) };
  });

export const optionSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(160, "Keep it under 160 characters."),
  subtitle: z.string().trim().max(120),
  description: z.string().trim().max(2000),
});
