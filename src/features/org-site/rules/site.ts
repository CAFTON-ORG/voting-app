import { z } from "zod";

import { THEME_IDS } from "@/config/themes";

export const SITE_LIMITS = {
  headline: 120,
  about: 1500,
  email: 120,
  link: 200,
  notice: 160,
  phone: 40,
  question: 160,
  answer: 600,
  faq: 8,
} as const;

/** Only http(s) links, so a saved link can never be a `javascript:` address. A bare "example.com" gets https://. */
export function safeLink(input: string): string | null {
  const value = input.trim();
  if (!value) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** A web address field: empty, or a safe http(s) link. */
const linkField = z
  .string()
  .max(SITE_LIMITS.link)
  .transform((value, ctx) => {
    const safe = safeLink(value);
    if (safe === null) {
      ctx.addIssue({ code: "custom", message: "Enter a web address like example.com." });
      return z.NEVER;
    }
    return safe;
  });

export const BUTTON_SHAPES = ["rounded", "pill", "square"] as const;
export type ButtonShape = (typeof BUTTON_SHAPES)[number];

/** The parts of the website the owner can show or hide. Votes are always listed. */
export const SITE_SECTIONS = {
  howItWorks: { label: "How voting works", hint: "Three steps every voter goes through. Written for you." },
  about: { label: "About us", hint: "Your About text." },
  faq: { label: "Questions", hint: "Your questions and answers." },
  contact: { label: "Contact", hint: "Email, phone and links." },
} as const;
export type SiteSection = keyof typeof SITE_SECTIONS;

const faqItem = z.object({
  q: z.string().trim().min(1, "Write the question.").max(SITE_LIMITS.question),
  a: z.string().trim().min(1, "Write the answer.").max(SITE_LIMITS.answer),
});

/** Everything the owner can change about the organization's public website, stored as JSON on the organization. */
export const siteSchema = z.object({
  theme: z.enum(THEME_IDS),
  headline: z.string().trim().max(SITE_LIMITS.headline),
  about: z.string().trim().max(SITE_LIMITS.about),
  email: z.union([z.literal(""), z.email("Enter an email address.").max(SITE_LIMITS.email)]),
  website: linkField,
  phone: z
    .string()
    .trim()
    .max(SITE_LIMITS.phone)
    .regex(/^[0-9+()\-.\s]*$/, "Use digits, spaces and + ( ) - only."),
  facebook: linkField,
  instagram: linkField,
  /** A short line in a bar above everything, for news such as a deadline. */
  notice: z.string().trim().max(SITE_LIMITS.notice),
  faq: z.array(faqItem).max(SITE_LIMITS.faq),
  sections: z.object({
    howItWorks: z.boolean(),
    about: z.boolean(),
    faq: z.boolean(),
    contact: z.boolean(),
  }),
  buttonShape: z.enum(BUTTON_SHAPES),
  /** Whether past events are listed under the current ones. */
  showPast: z.boolean(),
  /** Where the banner photo is stored, or empty. Set only by uploading one, never typed. */
  banner: z.union([z.literal(""), z.string().regex(/^[0-9a-f-]{36}\/[a-z0-9-]{1,120}\.(png|jpg|webp)$/)]).default(""),
});

export type SiteSettings = z.infer<typeof siteSchema>;

export const DEFAULT_SITE: SiteSettings = {
  theme: "ink",
  headline: "",
  about: "",
  email: "",
  website: "",
  phone: "",
  facebook: "",
  instagram: "",
  notice: "",
  faq: [],
  sections: { howItWorks: true, about: true, faq: true, contact: true },
  buttonShape: "rounded",
  showPast: true,
  banner: "",
};

/** Every read goes through here, so an old or damaged row falls back to defaults and never breaks the public page. */
export function parseSite(value: unknown): SiteSettings {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const result = { ...DEFAULT_SITE };
  for (const key of Object.keys(siteSchema.shape) as (keyof SiteSettings)[]) {
    const parsed = siteSchema.shape[key].safeParse(source[key]);
    if (parsed.success) Object.assign(result, { [key]: parsed.data });
  }
  return result;
}

/** What the footer of an organization's public pages says about it. */
export const contactOf = (site: SiteSettings) => ({
  about: site.about,
  email: site.email,
  website: site.website,
  phone: site.phone,
  facebook: site.facebook,
  instagram: site.instagram,
});

/** The corners of the website's buttons. */
export const BUTTON_RADIUS: Record<ButtonShape, string> = {
  rounded: "rounded-lg",
  pill: "rounded-full",
  square: "rounded-none",
};

/**
 * Which sections a page shows. Visitors see a section only when it is on and has something in it; the owner's preview
 * also shows an empty one that is on, with a line on how to fill it, as the booking sites do.
 */
export function visibleSections(site: SiteSettings, preview: boolean) {
  const filled: Record<SiteSection, boolean> = {
    howItWorks: true,
    about: site.about.length > 0,
    faq: site.faq.length > 0,
    contact: Boolean(site.email || site.phone || site.website || site.facebook || site.instagram),
  };
  const shown = (key: SiteSection) => site.sections[key] && (preview || filled[key]);
  return {
    howItWorks: shown("howItWorks"),
    about: shown("about"),
    faq: shown("faq"),
    contact: shown("contact"),
    filled,
  };
}
export type SiteContact = ReturnType<typeof contactOf>;
