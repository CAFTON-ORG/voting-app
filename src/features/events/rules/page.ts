import { z } from "zod";

import { THEME_IDS } from "@/config/themes";

export const CHOICE_LAYOUTS = ["cards", "list"] as const;
export type ChoiceLayout = (typeof CHOICE_LAYOUTS)[number];

export const PAGE_LIMITS = { headline: 120, button: 24, notice: 200, optionWord: 24 } as const;

/** How one event's public voting page looks. Stored as JSON on the event. */
export const pageSchema = z.object({
  theme: z.enum(THEME_IDS),
  headline: z.string().trim().max(PAGE_LIMITS.headline),
  button: z.string().trim().max(PAGE_LIMITS.button),
  notice: z.string().trim().max(PAGE_LIMITS.notice),
  optionWord: z.string().trim().max(PAGE_LIMITS.optionWord),
  /** Whether the public page introduces the choices before anyone signs in. */
  showChoices: z.boolean(),
  /** Choices as portrait photo cards (candidates, entries) or as a plain list (answers to a poll). */
  choiceLayout: z.enum(CHOICE_LAYOUTS),
  /** Where the cover photo is stored, or empty. Set only by uploading one, never typed. */
  cover: z.union([z.literal(""), z.string().regex(/^[0-9a-f-]{36}\/[a-z0-9-]{1,120}\.(png|jpg|webp)$/)]).default(""),
});

export type PageSettings = z.infer<typeof pageSchema>;

export const DEFAULT_PAGE: PageSettings = {
  theme: "ink",
  headline: "",
  button: "Vote now",
  notice: "",
  optionWord: "Choices",
  showChoices: true,
  choiceLayout: "cards",
  cover: "",
};

/** Every read goes through here, so an old or damaged row falls back to defaults and never breaks a public page. */
export function parsePage(value: unknown): PageSettings {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const result = { ...DEFAULT_PAGE };
  for (const key of Object.keys(pageSchema.shape) as (keyof PageSettings)[]) {
    const parsed = pageSchema.shape[key].safeParse(source[key]);
    if (parsed.success) Object.assign(result, { [key]: parsed.data });
  }
  return result;
}
