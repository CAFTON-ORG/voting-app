# Slices ship as skeletons; `auth` is filled in

`src/features/` ships mostly as **`README.md` files**, not code. Each folder
describes the shape its files should have. This keeps the template small and
un-opinionated about domains the user hasn't defined yet, while still committing
to the structure (ADR 0002).

Two things are real:

- **`features/auth/`** — fully implemented and wired to the `api-postgresql-template`
  backend through the proxy (ADR 0001). It's the worked example every other
  slice copies: `types → schema → service (apiClient) → hooks → components`.
- **`features/_template/`** — a copy-me folder. `cp -r _template <domain>` and
  work through its checklist.

## Consequences

- `pnpm build` compiles with only `auth` implemented; the skeleton READMEs are
  inert.
- A reader has to open the READMEs to know what's stubbed. The top-level
  `src/features/README.md` lists which slices are real.
- When you fill in a slice, delete that folder's READMEs as you add the real
  files — don't leave both.
