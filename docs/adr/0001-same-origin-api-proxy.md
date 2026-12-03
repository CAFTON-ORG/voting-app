# Same-origin API proxy

The browser never calls the backend directly. Every request goes to this app's
own `/api/*` route, and a catch-all handler
(`src/app/api/[...path]/route.ts` → `src/lib/api/proxy.ts`) forwards it 1:1 to
`API_ORIGIN` (the `api-postgresql-template` backend; `http://localhost:3001` in
development), relaying `Cookie` and `Set-Cookie` both ways.

## Why

The backend issues its refresh token as an `httpOnly` cookie. Proxying through
this app's own origin makes that a **first-party, same-site cookie** for the
browser: no CORS, no cross-site cookie restrictions, and the refresh token is
never readable by JavaScript. `apiClient` (`src/lib/api/client.ts`) just calls
relative `/api/...` paths and lets the browser attach the cookie automatically.

## Behaviour

- **Header hygiene.** Hop-by-hop headers (`host`, `connection`, `content-length`,
  …) are dropped; `x-forwarded-for/host/proto` are set so the backend's rate
  limiter and logs see the real client.
- **Failure modes.** Unreachable backend → `502`; no answer within 30 s → `504`;
  both as `{ message }` so `apiClient` surfaces them like any API error.
- **Request limits.** State-changing requests whose `Origin` names another host get
  `403` (defence in depth on top of SameSite cookies); bodies over 1 MB get `413`.
- **No caching.** Every proxied response carries `Cache-Control: no-store`; they
  contain tokens.
- **Off switch.** With `API_ORIGIN` unset the proxy answers `404`. That is
  monolith mode (ADR 0005).

## Access-token refresh

The access token is short-lived (15 minutes) and lives only in the TanStack Query
cache. `apiClient` attaches it, and when a call comes back `401` it asks the
registered **session bridge** (`features/auth/lib/session-bridge.ts`) for a new
one and replays the request once. The bridge is single-flight, because the refresh
token is single-use and rotating: concurrent 401s must share one refresh. If the
refresh fails the bridge clears the session and the layouts redirect to `/login`.
Refreshes are also serialised across browser tabs with the Web Locks API, since
rotation would otherwise sign one tab out. Public endpoints (login, register, refresh) pass `{ auth: false }` so a wrong
password is never mistaken for an expired token.

## Consequences

- The backend must serve the paths the feature services call
  (`/api/auth/login`, `/api/user/auth/send-otp`, `/api/user/profile`, …). A
  backend with a different layout needs a translation layer in `proxy.ts`.
- Request bodies are buffered, not streamed, before forwarding — fine for JSON,
  not for large uploads. Upload files directly to storage with a signed URL.
- Route handlers run on the server, so `API_ORIGIN` stays server-only (no
  `NEXT_PUBLIC_` prefix, validated in `src/lib/env.ts`) and the real backend
  origin is never shipped to the client.
- Route protection is client-side: the backend scopes the refresh cookie to
  `/api/auth`, so Next.js server code (including `proxy.ts`) cannot see it.
