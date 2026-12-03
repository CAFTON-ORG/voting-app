# One layout for monolith slices

Adds to ADR 0005. Learned building Cafton's internal system on this template, where nine business
domains drifted into different shapes (`actions.ts` in one, `actions/` in another, area files at the
root in a third) until a structure test and a single layout fixed it.

## Layout

```
features/<domain>/
├── types/    schemas/    rules/
├── repository/          data access, `server-only`
├── services/            server logic that is not a request
├── actions/             "use server", thin
└── components/          UI, never imports repository or services
```

Every layer is always a folder, with files named by area and `core.ts` for the main one. `features/_template-monolith` is the copy-me skeleton and `features/notes` the worked example.

## Enforcing it

Copy Cafton's `src/features/structure.test.ts`: it lists each feature folder and fails when the server
layers are single files, when a layer exists as both `x.ts` and `x/`, when the root holds anything
outside the standard parts, or when a `repository/` or `services/` file lacks `import "server-only"`.
