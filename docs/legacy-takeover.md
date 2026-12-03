# Taking over the first voting app's database

This app can reuse the database of the first, single-school voting app, keeping its data. The old tables move aside
into a `legacy` schema unchanged, this app's tables go into `public`, and the old rows are copied in as one
organization. Nothing old is deleted or edited.

The scripts are in `scripts/legacy/`:

| File                 | What it does                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `move-to-legacy.sql` | Moves the old app's 11 tables, 5 types and its `cast_ballot` into `legacy`, and takes the browser API's access away from them. It refuses to run if `legacy` already exists, if `public.events` is not the old app's, or if an old event is still open. |
| `import.sql`         | Creates the organization, imports its events and copies their rows, then checks every candidate's count and every event's totals against `legacy`. Any difference rolls the whole import back. It refuses to run twice.                                 |
| `run.mjs`            | Runs one step against `DIRECT_URL` as a single transaction. Without `--commit` it is a dry run that rolls back.                                                                                                                                         |
| `photos.mjs`         | Copies the old covers and candidate photos inside Supabase Storage into this app's `voting-media` bucket, and saves the new paths. It is a dry run without `--commit`.                                                                                  |
| `rehearse.mjs`       | Rehearses all of it on a local in-memory copy built from the old app's own migrations (`main` branch) and an export of its rows.                                                                                                                        |

The organization's name, address, plan and the events to import are constants at the top of `import.sql`.

## Order

1. **Back up.** Check that Supabase backups or point-in-time recovery are on, and take a dump of the `public` schema.
2. **Rehearse** on a fresh read-only export: `node scripts/legacy/rehearse.mjs <export.json> [<tally snapshot.json>]`.
   The export holds personal data, so keep it outside the repository.
3. **Turn the old app off** (maintenance). Finalize its events there first if you want them to arrive as finalized.
4. **Move:** run `pnpm legacy:move` (dry run), then `pnpm legacy:move -- --commit`.
5. **Deploy:** run `pnpm db:deploy`. The deploy guard reads `public` only, so it passes once the old tables are in
   `legacy`. Then run `GRANT voting_app TO postgres;` in the SQL editor.
6. **Import:** run `pnpm legacy:import` (dry run, with a summary), then `pnpm legacy:import -- --commit`.
7. **Photos:** run `pnpm legacy:photos` (dry run: it lists every cover and candidate photo and checks each opens). Then
   put `SUPABASE_SERVICE_ROLE_KEY` in `.env` for this run only, run `pnpm legacy:photos -- --commit`, and remove the
   key again. Supabase Storage copies each file from the old `candidate-media` bucket to `voting-media` as
   `<organization id>/cover-<event id>-legacy.<ext>` or `…/option-<choice id>-legacy.<ext>`, and the new paths are
   saved. The originals stay in `candidate-media`. A second run copies only what is still missing.
8. **Shrink the photos:** the copies are the first app's full-size files (2 MB each on average), which made pages with
   many choices slow. Run `node scripts/legacy/compress-photos.mjs` (dry run: prints the sizes), then with `--commit`
   (needs `SUPABASE_SERVICE_ROLE_KEY` for that run). Each becomes a WebP of the size the app's own uploads use (choices
   1000 px, covers 1600 px, under 900 KB, cached for a year). The large copies are removed from `voting-media`; the
   originals stay in `candidate-media`.
9. **Go live:** point the domain at this app and sign in as an old admin to check. Old links
   (`/events/<event>`, `/events/<event>/vote`, `/admin/login`) redirect (`next.config.ts`).

## Mapping

- **Admins become members:** ADMIN → owner, MODERATOR → officer, AUDITOR → auditor. Removed admins stay removed.
  Old invitations are not imported.
- **Accounts:** sign-in stays on the same Supabase project, so every Google account keeps its id. Members land in the
  organization, and past voters cannot vote again in an imported event.
- **Events:** the state carries over, and events become domain events with the same domains. They are imported
  sealed, with results visibility private (change it per event).
- **Questions and choices:** categories become single-choice questions, and candidates become choices. The ballot
  number is kept as the choice's position.
- **Ballots** are copied with new ids, in random order, with no time. Each gets a random receipt that can never be
  checked, since the old app gave none.
- **Audit log:** the old history is kept, marked "(first voting app)". The per-ballot lines are summed into one line
  per event.

## Undo

Before go-live, drop this app's tables and move the `legacy` objects back with `ALTER … SET SCHEMA public`, then turn
the old app on again. Nothing in `legacy` was changed.
