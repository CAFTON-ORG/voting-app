# `features/_template-monolith/`: copy me for a monolith slice

Use this when the data lives in this app's own database (ADR 0005, 0008). For a slice that talks to a
separate backend, copy `features/_template` instead.

```
cp -r src/features/_template-monolith src/features/<name>
```

```
<name>/
├── types/              shapes (`core.ts`, then one file per area)
├── schemas/            Zod, shared by the form and the action
├── rules/              pure business rules: no database, unit tested
├── repository/         data access: the only code that touches the database. `server-only`
├── services/           server logic that is not a request: transactions, jobs, email. `server-only`
├── actions/            "use server" mutations, thin: authorize, parse, write, revalidate
└── components/         UI. Never imports repository or services
```

Read: page (Server Component) → `repository/` → database.
Write: `<form action>` → `actions/` → `schemas` parse → `services/` or `repository/` → `revalidatePath`.

Each layer calls only the one below it, and it is the same three layers as
`api-postgresql-template` (controllers, services, repositories). Moving a slice behind an API later
means the `services/` and `repository/` folders move across unchanged and `actions/` become the controllers.

Every layer is always a folder, with files named by area (`repository/orders.ts`) and `core.ts` for the main one.
Do not mix this with the API-backed layout in one slice: there, `services/` means _API client calls_
and lives in the browser bundle; here it means server-only logic.

`features/notes` is the worked example of this layout.

## Tests

Every slice ships with tests (`pnpm verify` runs them; `src/features/structure.test.ts` checks the layout):

- `rules/core.test.ts` beside the rules: plain unit tests, no mocks.
- `actions/<area>.test.ts` beside each action file: mock `next/cache` and `@/server/auth`, call the
  action, and assert it validates on the server, scopes by owner and revalidates (see `features/notes`).
- Components with logic get a `*.test.tsx` (Testing Library, `// @vitest-environment jsdom`).
- A journey and an axe check per new page in `e2e/`.
