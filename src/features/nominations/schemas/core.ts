import { z } from "zod";

import { moment } from "@/features/events/schemas/core";

import { NOMINATION_LIMITS } from "../rules/nomination";

export const nominationSchema = z.object({
  contestId: z.uuid("Pick a position or category."),
  name: z.string().trim().min(1, "Enter the name.").max(NOMINATION_LIMITS.name, "Keep the name under 160 characters."),
  subtitle: z.string().trim().max(NOMINATION_LIMITS.subtitle, "Keep it under 120 characters."),
  statement: z.string().trim().max(NOMINATION_LIMITS.statement, "Keep it under 2,000 characters."),
  /** Nobody is put on a ballot without knowing. */
  agreed: z.literal(true, "Confirm that this person agrees to stand."),
});

export const settingsSchema = z.object({
  open: z.boolean(),
  /** Wall-clock time in the organization's zone, or empty for no closing time. */
  closesAt: z.union([z.literal(""), moment]),
});

export const DECISIONS = ["accept", "decline"] as const;
export type Decision = (typeof DECISIONS)[number];
