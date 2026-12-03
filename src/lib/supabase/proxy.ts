import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Keeps the Supabase session fresh: refreshes an expiring access token and writes the new cookies
 * onto both the request (so this render sees them) and the response (so the browser keeps them).
 * It never decides who may see a page; that is `requireUser`/`requireTenant`, next to the data.
 */
export async function refreshSession(request: NextRequest, response: NextResponse) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  // Public marketing pages and static assets never need a session.
  if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });
  // getClaims() checks the token's signature locally (no round trip to Supabase on every navigation) and
  // still refreshes an expiring session. Pages re-check access next to the data.
  await supabase.auth.getClaims();
}
