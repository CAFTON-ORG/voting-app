import { NextResponse, type NextRequest } from "next/server";
import { isValidSlug } from "@/features/tenancy/rules/slug";
import { buildCsp, cspHeaderName, resolveCspMode } from "@/lib/csp";
import { refreshSession } from "@/lib/supabase/proxy";

// 1. Refreshes the Supabase session cookies (lib/supabase/proxy.ts). Who may see what is decided
//    by requireUser()/requireTenant() next to the data, never here.
// 2. A per-request nonce Content-Security-Policy (see lib/csp.ts and ADR 0007). Set CSP=off or
//    CSP=report-only to turn it down while you adopt it.

/** An organization's website and an event's public page may be embedded; the ballot and everything else may not. */
const EVENT_PAGE = /^\/vote\/[a-z0-9-]{3,60}\/?$/;
const embeddable = (path: string) => {
  if (EVENT_PAGE.test(path)) return true;
  // One segment that an organization could own: never an app page, whose names are all reserved.
  const single = /^\/([a-z0-9-]+)\/?$/.exec(path);
  return single !== null && isValidSlug(single[1]);
};

/** Paths that keep working in maintenance: the health check, the scheduled job and the page itself. */
const DURING_MAINTENANCE = /^\/(maintenance|api\/(health|cron))(\/|$)/;

/**
 * Set MAINTENANCE_MODE=1 to pause the site: every page answers with the maintenance screen and a 503 (with Retry-After, so
 * search engines come back later), while the health check and the scheduled job keep working.
 */
function maintenance(request: NextRequest): NextResponse | null {
  if (process.env.MAINTENANCE_MODE !== "1") return null;
  if (DURING_MAINTENANCE.test(request.nextUrl.pathname)) return null;
  return NextResponse.rewrite(new URL("/maintenance", request.url), {
    status: 503,
    headers: { "Retry-After": "3600" },
  });
}

export async function proxy(request: NextRequest) {
  const paused = maintenance(request);
  if (paused) return paused;
  const isProduction = process.env.NODE_ENV === "production";
  const mode = resolveCspMode(process.env.CSP, isProduction);
  if (mode === "off") {
    const response = NextResponse.next({ request });
    await refreshSession(request, response);
    return response;
  }

  const nonce = btoa(crypto.randomUUID());
  // Behind a TLS-terminating proxy the app sees http; x-forwarded-proto tells the truth.
  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const csp = buildCsp(nonce, {
    isProduction,
    upgradeInsecure: isProduction && protocol === "https",
    allowFraming: embeddable(request.nextUrl.pathname),
  });
  const headerName = cspHeaderName(mode);

  // Next.js reads the nonce from the *request's* CSP header while rendering and stamps it on its
  // own scripts; `x-nonce` hands it to our layout (for the theme script).
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(headerName, csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(headerName, csp);
  await refreshSession(request, response);
  return response;
}

export const config = {
  matcher: [
    {
      // Every page; not API routes, build assets, or files with an extension (icons, images).
      source: "/((?!api|_next/static|_next/image|.*\\..*).*)",
      // Link prefetches do not render a document, so they do not need a nonce.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
