import type { NextConfig } from "next";

import { RESERVED } from "./src/features/tenancy/rules/slug";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Browsers ignore HSTS over plain http, so this is safe in development too.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Lets a second dev server (the local demo, tests) run beside the main one without fighting over the build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  experimental: {
    // Keep a page the person has already opened for 30 seconds in the browser, so going back to it, or clicking between
    // pages of the dashboard, shows it at once. Every save revalidates, which clears it, so nothing shown is stale after a change.
    staleTimes: { dynamic: 30 },
  },
  // Links shared by the first voting app, which this app took over (scripts/legacy): its event pages were
  // /events/<event address> and /events/<event address>/vote, and its admins signed in at /admin/login. Here /events/<id>
  // is the dashboard, so only an address that is not an id (the first app's slugs) is sent to the event's public page.
  async redirects() {
    const oldEvent = ":slug((?!new$)(?![0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$)[a-z0-9-]{3,60})";
    return [
      { source: `/events/${oldEvent}`, destination: "/vote/:slug", permanent: true },
      { source: `/events/${oldEvent}/vote`, destination: "/vote/:slug", permanent: true },
      { source: "/admin/login", destination: "/sign-in", permanent: true },
      { source: "/admin/accept-invitation", destination: "/sign-in", permanent: true },
    ];
  },
  // Baseline security headers — safe defaults for any deployment. Extend per app.
  // A Content-Security-Policy is deliberately not set here: a useful one needs
  // per-request nonces (see the Next.js CSP guide) and is specific to each app.
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Everything refuses to be framed except the public website and event pages (embedded on another site).
      // The CSP frame-ancestors in proxy.ts is the precise rule; this covers browsers that only read X-Frame-Options.
      // Pages of more than one segment, except an event's own page.
      { source: "/((?!vote/[^/]+/?$)[^/]+/.+)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      // The home page and every app page at the top level. An organization's website (/<slug>) is not in this list.
      { source: "/", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: `/:first(${[...RESERVED].join("|")})`, headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: "/vote/:slug/:step+", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
    ];
  },
};

export default nextConfig;
