# Going live

Use a **new** Supabase project. Never point this app at the database of the earlier single-school voting app: its live
data must stay as it is. `pnpm db:deploy` checks first and stops, changing nothing, if the database has the old app's
tables or another project's migrations. Deploy this app as a **new** hosting project too: do not merge it into the
branch the live app deploys from.

- [ ] Environment variables from `.env.example` are set on the host (`SITE_URL`, database, Supabase, `CRON_SECRET`).
- [ ] `pnpm db:deploy`, then `GRANT voting_app TO postgres;` (or your login role).
- [ ] `INSERT INTO platform_admins (email) VALUES ('you@example.com');`
- [ ] Supabase: Google provider on, email sign-ups off, `<SITE_URL>/auth/callback` allowed.
- [ ] The storage bucket `voting-media` exists.
- [ ] Upstash configured, so rate limits on codes and receipts are shared between servers.
- [ ] The scheduled job runs (`vercel.json` calls `/api/cron/schedule`).
- [ ] If voters are emailed: `RESEND_API_KEY` and `MAIL_FROM` set, a test invitation received, and the sending rate
      checked against the largest voter list.
- [ ] Confirm as the `anon` key that no table can be read and no function can be run.
- [ ] Rehearse one event from creation to finalized results.
- [ ] Load test before promising a voter capacity.
- [ ] Legal review of the privacy page and terms.
