/**
 * The Google OAuth client this site signs in with. Public by design (it is in every sign-in page). When set, the
 * sign-in pages show Google's own button and the account chooser names this app; when empty, sign-in goes through
 * Supabase's Google redirect instead. It must be the same client as in Supabase's Google provider.
 */
export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? "";
