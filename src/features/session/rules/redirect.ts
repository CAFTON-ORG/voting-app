/**
 * Where to send the user after signing in. Only same-site relative paths are allowed; anything
 * else (absolute URLs, `//evil.com`, `/\evil.com`) falls back, so a crafted `?next=` link cannot
 * turn sign-in into an open redirect.
 */
export function safeRedirectPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // Browsers drop tabs and line breaks from an address, so "/<tab>/evil.com" would be read as "//evil.com".
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next;
}
