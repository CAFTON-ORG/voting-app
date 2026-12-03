import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/features/session/rules/redirect";
import { redirectCodeSchema } from "@/lib/input";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** The page an emailed confirmation or password-reset link lands on: trade the code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = redirectCodeSchema.safeParse(searchParams.get("code"));
  const next = safeRedirectPath(searchParams.get("next"), "/dashboard");

  if (isSupabaseConfigured && code.success) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code.data);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/sign-in?error=link", origin));
}
