# Security

## Reporting a vulnerability

Please do not open a public issue. Email **security@cafton.com** with a description and steps to reproduce. We aim to acknowledge within 3 business days.

## What this template already does

- Short-lived access tokens, rotating `httpOnly` refresh cookie, single-flight refresh (API-backed mode).
- Server-side sessions behind an opaque httpOnly, Secure cookie (`__Host-` prefixed when the site URL is https), revocable; scrypt password hashing; email verification; one-time reset links; optional TOTP two-factor with recovery codes; rate-limited sign-in; owner-scoped data access (monolith mode).
- A nonce-based Content-Security-Policy (see `docs/adr/0007-content-security-policy.md`).
- Same-origin API proxy with origin check, 1 MB body limit, timeout, `no-store`.
- Baseline security headers in `next.config.ts`.

## Before you deploy

- Never set `ENABLE_DEMO_USER` or `ENABLE_E2E_OUTBOX`.
- Monolith: replace the in-memory user, session and token repositories with your database, configure email (`RESEND_API_KEY`, `MAIL_FROM`), and encrypt TOTP secrets at rest.
- More than one instance: set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so rate limits are shared.
- Extend the CSP (`src/lib/csp.ts`) for any third-party origin you add; try `CSP=report-only` first.
- Have counsel review the privacy policy and terms, and replace the demo data services.
