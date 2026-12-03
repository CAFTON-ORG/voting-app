/** The address of an organization's website: /<slug>. Mirrors the database check on organizations.slug. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/**
 * Words an organization may not take. Websites live at the root of the site (cafton.com/<slug>), so every top-level
 * route of the app is here, with the names a site usually needs later. A test checks the app's routes against it.
 */
export const RESERVED = new Set([
  "about",
  "account",
  "activity",
  "admin",
  "api",
  "app",
  "assets",
  "auth",
  "billing",
  "blog",
  "book",
  "careers",
  "contact",
  "dashboard",
  "dev-media",
  "docs",
  "events",
  "faq",
  "features",
  "forgot-password",
  "help",
  "invite",
  "legal",
  "login",
  "logout",
  "maintenance",
  "mfa",
  "new",
  "o",
  "onboarding",
  "plans",
  "pricing",
  "privacy",
  "register",
  "reports",
  "reset-password",
  "security",
  "select-organization",
  "settings",
  "sign-in",
  "sign-out",
  "sign-up",
  "signin",
  "signup",
  "sitemap",
  "static",
  "status",
  "support",
  "suspended",
  "team",
  "terms",
  "vote",
  "voters",
  "votes",
  "voting",
  "voting-types",
  "website",
  "www",
]);

/** "Smash Pickleball Club!" -> "smash-pickleball-club". Accents are dropped, not transliterated. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !RESERVED.has(slug);
}

/** The next candidate after a clash: "club" -> "club-2" -> "club-3". Stays within 40 characters. */
export function nextSlug(slug: string): string {
  const match = /^(.*?)-(\d+)$/.exec(slug);
  const base = match ? match[1] : slug;
  const n = match ? Number(match[2]) + 1 : 2;
  const suffix = `-${n}`;
  return base.slice(0, 40 - suffix.length).replace(/-+$/g, "") + suffix;
}
