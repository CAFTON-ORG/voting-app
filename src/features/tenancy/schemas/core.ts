import { z } from "zod";

import { THEME_IDS } from "@/config/themes";
import { isTimeZone } from "@/lib/time-zones";

import { isValidSlug, slugify } from "../rules/slug";

export const createOrganizationSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the name of your organization.").max(80, "Keep it under 80 characters."),
    slug: z.string().trim().toLowerCase().optional(),
    /** The website's color. Anything that is not one of the themes is ignored. */
    theme: z.string().trim().optional(),
    /** The zone the browser reports. Anything unknown is ignored and the database's default is used. */
    timeZone: z.string().trim().optional(),
  })
  .transform((value, ctx) => {
    const slug = value.slug ? value.slug : slugify(value.name);
    if (!isValidSlug(slug)) {
      ctx.addIssue({
        code: "custom",
        path: ["slug"],
        message: "Use 3-40 letters, numbers or hyphens, and not a reserved word.",
      });
      return z.NEVER;
    }
    const theme = z.enum(THEME_IDS).safeParse(value.theme);
    const timeZone = value.timeZone && isTimeZone(value.timeZone) ? value.timeZone : null;
    return { name: value.name, slug, theme: theme.success ? theme.data : null, timeZone };
  });

export type CreateOrganizationInput = z.output<typeof createOrganizationSchema>;
