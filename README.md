# Voting SaaS

Online voting for any kind of vote: student elections, pageants, awards, board elections, resolutions, contest scoring
and polls. Each organization gets a dashboard, a public website and a voting page per event. Built on the same
architecture as booking-saas: Next.js 16, Prisma and Postgres, multi-tenant.

## Try it on your computer (nothing to sign up for)

```bash
pnpm install
pnpm dev:local
```

Open <http://localhost:3000> (add `-- --port=3111` if 3000 is taken). You are signed in as a built-in "Dev Preview"
user (`dev@voting.local`) with a real Postgres engine (PGlite) saving to `.local-db`. Start clean with
`pnpm dev:local -- --reset`.

1. Open `/dashboard`, then name your organization.
2. **Events**, New event: pick a starting point. In the **Ballot editor**, drag questions in and add choices.
3. Open voting, then open `/vote/<event-address>` and vote.
4. Close voting to seal the ballots, see **Results** and print the record to sign.

Choice photos you upload in this mode are kept in `.local-media`.

This mode is for testing only.

## Scripts

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev:local` | Local database plus the app                                          |
| `pnpm verify`    | Lint, types, tests and a production build                            |
| `pnpm test`      | Tests only (in-memory database)                                      |
| `pnpm db:deploy` | Check `DIRECT_URL` is this app's own database, then apply migrations |

## How it is organised

`src/features/<module>/` holds one module each, in the same layers. Modules: `tenancy`, `session`, `admin`, `plans`,
`events`, `nominations`, `voters`, `public-voting`, `results`, `org-site`, `voting-page`, `notifications`.

Rules that matter: [AGENTS.md](AGENTS.md). Decisions: [docs/adr](docs/adr). Deploying: [docs/going-live.md](docs/going-live.md).

## Beyond the vote itself

- **Nominations:** while an event is a draft, the people who may vote can put names forward; the organizer accepts or
  declines each one before it appears on the ballot. Not available with access codes, since nobody signs in.
- **Motions:** a pass threshold per yes-or-no question (majority, two thirds, three quarters; abstentions not counted)
  and a quorum per event, both locked once voting opens.
- **Voter emails:** invitations, reminders and the results to a voter list. Needs `RESEND_API_KEY` and `MAIL_FROM`; the
  scheduled job sends what is queued.
- **After the count:** a screen to announce winners on a projector, a printable record with signature lines, CSV
  downloads, a copy of the event for next time, and erasing names and emails once results are final.

## Not built yet

Weighted or proxy voting, judge panels with criteria, paid plans and online billing, a subdomain or custom domain per
organization, SMS, and moving data from the earlier app.
