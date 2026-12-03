/**
 * Content-Security-Policy: a response header that tells the browser exactly where scripts,
 * styles, images and connections may come from. If an attacker manages to inject a
 * `<script>` into a page (XSS), the browser refuses to run it, because it is not on the list.
 *
 * Scripts are allowed by a **nonce**: a random value generated for every request, put in the
 * header and on the page's own `<script>` tags (Next.js does that automatically). An injected
 * script cannot know the nonce, so it cannot run. `'strict-dynamic'` lets those trusted scripts
 * load the chunks they need. Because the nonce changes per request, pages must be rendered per
 * request (not prebuilt) — see docs/adr/0007-content-security-policy.md.
 *
 * Pure and dependency-free so `proxy.ts` and tests can import it.
 */
export type CspMode = "enforce" | "report-only" | "off";

/** `CSP` env wins; otherwise strict in production and off in development (React needs `eval` there). */
/** The Supabase project origin, so images served from its Storage are allowed. Empty when Supabase is not set up. */
function supabaseOrigin(): string {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
}

export function resolveCspMode(configured: string | undefined, isProduction: boolean): CspMode {
  if (configured === "enforce" || configured === "report-only" || configured === "off") return configured;
  return isProduction ? "enforce" : "off";
}

/**
 * `upgradeInsecure` adds `upgrade-insecure-requests` (the browser turns http subrequests into https).
 * Only turn it on for requests that arrived over https: on plain `http://localhost` (for example
 * `next start` on your machine) the browser would upgrade fetches the server cannot answer, and
 * every Server Action would fail with an SSL error.
 */
export function buildCsp(
  nonce: string,
  {
    isProduction = true,
    upgradeInsecure = false,
    allowFraming = false,
  }: { isProduction?: boolean; upgradeInsecure?: boolean; allowFraming?: boolean } = {},
): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProduction ? "" : " 'unsafe-eval'"}`,
    // Inline styles are allowed: UI libraries position popovers and size bars with style attributes,
    // and injected CSS is a far smaller risk than injected script.
    // Google's sign-in button brings its own stylesheet.
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    // Google profile photos, and organization logos from Supabase Storage.
    `img-src 'self' blob: data: https://*.googleusercontent.com${supabaseOrigin() ? ` ${supabaseOrigin()}` : ""}`,
    "font-src 'self'",
    // Add the origins your pages call from the browser (analytics, a separate API, …).
    "connect-src 'self' https://accounts.google.com/gsi/",
    // Google's sign-in button and account chooser are drawn in a frame from Google.
    "frame-src https://accounts.google.com/gsi/",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Only public voting pages may be embedded on an organization's own website (see proxy.ts).
    allowFraming ? "frame-ancestors *" : "frame-ancestors 'none'",
  ];
  if (upgradeInsecure) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export const cspHeaderName = (mode: Exclude<CspMode, "off">) =>
  mode === "report-only" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
