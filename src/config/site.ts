/**
 * Brand and site-wide constants. Rename the app here: nothing else hard-codes
 * the product name, title or description.
 */
const configuredUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;

export const siteConfig = {
  name: "Cafton",
  description: "Online voting for elections, awards, resolutions, contests and polls.",
  /** Canonical origin, used for `metadataBase` and absolute links. Set SITE_URL in production. */
  url: URL.canParse(configuredUrl ?? "") ? configuredUrl!.replace(/\/$/, "") : "http://localhost:3000",
} as const;
