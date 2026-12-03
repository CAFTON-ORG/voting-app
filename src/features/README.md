# `src/features/` — domain slices

Every domain lives in its own folder here. A slice owns **everything** needed to
work on that domain: its components, its data hooks, its API calls, its
validation, its types. Nothing domain-specific lives outside `features/`.

> Most slices ship as `README.md` files describing what each file should contain
> (ADR 0004). `auth/` is the exception — it's fully implemented and wired to the
> `api-postgresql-template` backend. Copy `_template/` to start a real one.

## Anatomy of a slice

```
features/<domain>/
├── components/     React components that know about this domain
├── hooks/          useQuery / useMutation wrappers — the only thing pages call
├── services/       the apiClient calls (the only file that names backend paths)
├── schemas/        Zod schemas for forms and payloads (skip for read-only slices)
└── types.ts        the domain's TypeScript types
```

## Data flow (never skip a layer)

```
page / component  →  feature hook  →  feature service  →  apiClient  →  /api/* proxy  →  backend
```

- A component **never** imports a service or `fetch` directly — it goes through a hook.
- A hook **never** names an API path — it calls its service.
- The service is the **only** file that knows the backend's routes.

## Import rules

- A slice may import another slice's **public surface** (hooks, types) — e.g.
  everything reads `auth`'s `useSession`. Keep those imports shallow and
  one-directional; never create a cycle.
- Cross-cutting UI with no domain knowledge goes in `src/components/`, not here.

## The slices in this template

| Slice                                          | Status                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [`auth/`](./auth/)                             | **Implemented.** Session, register / login / forgot-password, profile setup.                         |
| [`notes/`](./notes/)                           | **Implemented (monolith).** Server Components + Server Actions + repository. Delete when not needed. |
| [`_template/`](./_template/)                   | Skeleton. Copy it to start a new domain.                                                             |
| [`_template-monolith/`](./_template-monolith/) | Skeleton for a monolith slice (repository, services, actions). ADR 0008.                             |
