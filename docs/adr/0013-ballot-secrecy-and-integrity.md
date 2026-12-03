# 13. Ballot secrecy and integrity

Status: **Accepted** (2026-11-27).

## Decision

- A participation (who voted) and a ballot (what was chosen) share no column.
- Ballots store no time.
- `cast_ballot` takes a shared lock on the event, so voters do not queue behind each other while closing waits for them.
- When an event closes, `seal_event` deletes its ballots and writes them again with new ids, in random order, in one
  transaction. Only receipt hashes and choices survive.
- Per-choice counts are not computed while voting is open.
- Triggers lock the ballot, names and eligibility once voting opens, and forbid impossible state changes.
- The application role can add and read ballots, never change or delete them.

## Motions, quorum and erasing

- A pass threshold counts Yes and No only. The first choice of the question is the one that must carry. A missed quorum
  overrides the count.
- Erasing voter details is allowed only for a finalized event. It keeps that a ballot slot was used, so turnout still
  adds up, and cannot be undone.

## What this does not give

The link is not cryptographically impossible. While an event is open, Postgres' row transaction ids connect a
participation to its ballot for anyone with direct database access, and backups or logs taken before sealing keep that
link until they expire. Public wording must say so. Verifiable or blind-signature voting would be a separate design.

## Open

- Load test casting under the shared lock at advertised capacity, including whether a busy event delays closing.
