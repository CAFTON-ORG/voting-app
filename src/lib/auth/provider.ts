/** Whether this session was signed in with Google, from the verified token's own claims. */
export function isGoogleAccount(appMetadata: unknown, amr?: unknown): boolean {
  const meta = (appMetadata ?? {}) as { provider?: unknown; providers?: unknown };
  const linked = meta.provider === "google" || (Array.isArray(meta.providers) && meta.providers.includes("google"));
  const password =
    Array.isArray(amr) && amr.some((entry) => (entry as { method?: unknown } | null)?.method === "password");
  return linked && !password;
}
