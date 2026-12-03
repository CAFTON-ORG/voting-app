# Two architecture modes: API-backed and monolith

The template supports two ways of getting data, chosen **per feature slice**, so
one codebase can be a pure frontend, a full-stack monolith, or a mix.

|                        | **API-backed** (default)                                | **Monolith**                                                 |
| ---------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| Data lives in          | A separate backend (`api-postgresql-template`, …)       | This app's own server (database via an ORM)                  |
| Read path              | hook → service → `apiClient` → `/api/*` proxy → backend | Server Component → `repository/` → repository                |
| Write path             | mutation hook → service → `apiClient` → proxy → backend | `<form action>` → Server Action → repository                 |
| Server state on client | TanStack Query                                          | None needed (the server renders it; `revalidatePath`)        |
| Auth                   | `features/auth` (tokens from the backend)               | Your choice: Auth.js, Better Auth, Supabase, cookie sessions |
| `API_ORIGIN`           | **Set**: the proxy forwards to it                       | **Unset**: the proxy answers 404                             |
| Reference in the repo  | `features/auth`                                         | `features/notes` + `src/server/`                             |
| Deployables            | 2 (frontend + API)                                      | 1                                                            |

## When to use which

**Choose monolith** when there is one web client, the team is small, and the
backend logic is mostly "read and write my own database": websites with a CMS or
CRM, internal tools, dashboards, MVPs. One repo, one deploy, one language, no
network hop, shared types, and Server Actions replace most REST endpoints.

**Choose API-backed** when more than one client needs the same backend (a mobile
app, partners, other services), when the backend needs things a Next.js server is
bad at (long-running jobs, WebSockets, queues), or when separate teams own the
frontend and backend. You pay for it with two deployables, an HTTP contract to
keep in sync, and token handling.

**Mix them** when part of the product is shared and part is not: for example
auth, billing and notifications from the shared API, plus a monolith slice that
owns a database table only this web app uses. Slices do not care which style
their neighbours use.

When in doubt, start with the monolith and extract an API later: moving a
`repository/` + `actions/` pair behind HTTP is mechanical, whereas collapsing
two repos back into one is not.

## How each mode is wired

**API-backed.** `API_ORIGIN` points at the backend. The browser only ever calls
this app's `/api/*`; `src/app/api/[...path]/route.ts` forwards to the backend so
its `httpOnly` refresh cookie becomes first-party (ADR 0001). `apiClient` attaches
the access token, and on a 401 refreshes it once and replays the request.

**Monolith.** Leave `API_ORIGIN` empty. Server code lives in:

```
src/server/                    server-only infrastructure shared by slices
└── repositories/              data access; the only code that touches the database
src/features/<domain>/
├── repository/               server-only reads and writes, called from Server Components and actions
├── actions/                   "use server" mutations: authorize, validate, write, revalidate
├── schemas/                   Zod, shared by the form and the action
└── components/                Server Components for display, small Client Components for forms
```

Rules that keep it safe:

- Every Server Action is a public HTTP endpoint. Authenticate, authorize and
  validate inside it; client-side validation is only a convenience.
- Anything that touches the database imports `server-only` so a Client Component
  cannot pull it into the browser bundle.
- Pages stay thin and compose slice components, exactly as in API-backed mode.
- Return plain serialisable data (ISO date strings, not `Date`) across the
  server/client boundary.

## Using the template as a monolith

1. Leave `API_ORIGIN` unset in `.env.local`.
2. Delete what you will not use: `src/features/auth`, `src/app/(auth)`,
   `src/app/(dashboard)` (or rewrite its layout to read a server session),
   `src/lib/api`, `src/app/api`, `src/providers/query-provider.tsx` (and its
   mount in `app/layout.tsx`), `src/lib/auth`.
3. Add your ORM (`pnpm add prisma @prisma/client`), put the client in
   `src/server/db.ts`, and replace the in-memory bodies in
   `src/server/repositories/*`.
4. The sign-in loop is already there as a reference (see "Monolith auth" below):
   replace `server/repositories/users.repository.ts` with your database, or swap
   `server/session.ts` + `server/auth.ts` for Auth.js / Better Auth / your
   provider. Keep the `requireUser()` seam, configure email (`RESEND_API_KEY`, `MAIL_FROM`).
5. Copy `features/notes` for each new domain.

## Monolith identity (reference)

`app/(examples)` is a complete, working account system for monolith mode. Delete the
group when you have your own slices, or keep and extend it.

| Capability              | Where                         | How                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registration            | `/sign-up`, `signUp`          | Password of 10+ characters; the same response whether or not the email exists                                                                                                                                            |
| Email verification      | `/verify-email`               | One-time link, 24 h; sign-in is blocked until confirmed; confirming needs a click so mail scanners cannot burn the token                                                                                                 |
| Sign-in                 | `/sign-in`, `signIn`          | scrypt hashes, constant-time compare, one error for unknown email and wrong password, open-redirect-safe `?next=`                                                                                                        |
| Password reset          | `/recover`, `/reset-password` | One-time link, 1 h; resetting signs every device out; links built from `siteConfig.url`, never the Host header                                                                                                           |
| Two-factor (TOTP)       | `/security`                   | RFC 6238 (works with 1Password, Authy, Google Authenticator), QR code, replay protection, 10 hashed recovery codes                                                                                                       |
| Sessions and revocation | `server/session.ts`           | Opaque random token in an httpOnly, Secure cookie (`__Host-` prefixed once `SITE_URL` is https); only its SHA-256 is stored; sign out, sign out other devices, revoke one device, password change/reset revokes the rest |
| Brute-force limits      | `server/rate-limit.ts`        | Per email and per IP; shared across instances with Upstash Redis (`UPSTASH_REDIS_REST_*`), otherwise per process; falls back to memory if Redis is down                                                                  |
| Secure check            | `server/auth.ts`              | `requireUser()` at the top of every protected page, query and action                                                                                                                                                     |
| Optimistic guard        | `src/proxy.ts`                | Redirects a cookie-less visit early; **never the only check**                                                                                                                                                            |

Authorization is enforced in the repository: every `notesRepository` method takes the
owner's id, so a forgotten check upstream cannot leak another user's rows.

Email goes through `server/mailer.ts`: Resend when `RESEND_API_KEY` and `MAIL_FROM` are
set, console otherwise in development, and an error in production if nothing is
configured (so password-reset mail is never silently dropped).

**Storage is in memory** (users, sessions, tokens), like the rest of the example: the
flows are real, the persistence is a stand-in. Replace the three repositories in
`server/repositories` with your database; nothing above them changes. In a real database
also encrypt the TOTP secret at rest and add a job that deletes expired sessions and tokens.

The demo account (`demo@example.com` / `demo1234`) is seeded in development and test only.
A production build seeds it only with `ENABLE_DEMO_USER=true`, which exists for e2e runs
and throwaway demos — never set it on a real deployment.

Not included: social login/passkeys (use Auth.js or Better Auth and keep the
`requireUser()` seam), account deletion, and an admin UI.

## Considered options

- **Two separate templates (one monolith, one API-backed).** Rejected: they would
  share the UI kit, tooling and conventions, and drift apart. Slice-level choice
  keeps one source of truth.
- **A runtime flag that swaps implementations behind one interface.** Rejected:
  the two styles have different shapes (hooks and cache vs. Server Components
  and actions); hiding both behind one abstraction costs more than it saves.

## Consequences

- The default experience is unchanged: with `API_ORIGIN` set, the app is the
  API-backed frontend it has always been.
- The `features/auth` slice is API-backed only. Monolith mode ships its own identity
  reference (`features/account`, `server/`); see above for what it covers and what it does not.
- Next.js `proxy.ts` / server-side route protection is not used in API-backed
  mode: the refresh cookie is scoped to `/api/auth` by the backend, so server
  code cannot see it and route guarding happens on the client (`useRequireAuth`).
  A monolith with its own session cookie can and should guard on the server.
