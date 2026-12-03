# 10. One modular monolith; no separate API backend

Status: **Accepted** (carried over from booking-saas, 2026-11-27).

One Next.js app, one deploy. Server Components read through repositories, Server Actions write, and the few route
handlers are the sign-in callback, the scheduled job, a health check and the CSV download. Supabase supplies Postgres,
sign-in and file storage only.

Each module under `src/features` has the same layers: `types`, `schemas`, `rules` (pure and tested), `repository`,
`services`, `actions`, `components`. Add an API service only when a second client or long-running work actually exists.
