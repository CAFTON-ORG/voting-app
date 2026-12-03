# Feature-slice architecture

Domain code lives in `src/features/<domain>/`, each slice owning its own
`components/`, `hooks/` (TanStack Query), `services/` (the calls to `apiClient`),
`schemas/` (Zod), and `types.ts`. The `src/app/` tree stays thin — a page
composes a feature's exported components and nothing more. We chose this over
grouping by technical layer (`src/hooks/`, `src/services/`, …) so that everything
you touch to change one domain is in one folder, and unrelated domains never
bleed into each other.

## Data flow — never skip a layer

```
page / component  →  feature hook (useQuery/useMutation)  →  feature service  →  apiClient  →  /api/* proxy
```

A component never calls a service or `fetch` directly; a hook never names an API
path; the service is the only file that knows the backend's routes.

## The `features/` vs `components/` boundary

- `src/components/ui/` — generated shadcn primitives, no app logic.
- `src/components/layout/` and `src/components/shared/` — cross-feature building
  blocks (sidebar, page header, loading screens). If two unrelated features both
  need it and it holds no domain logic, it goes here.
- `src/features/<domain>/components/` — anything that knows about a domain
  concept, even if visually generic.

## Consequences

- A feature may import another feature's public surface — e.g. everything reads
  `features/auth`'s `useSession`. Keep those imports shallow and one-directional.
- `src/providers/` holds app-wide React context providers only (query client,
  theme); it is not a feature.
