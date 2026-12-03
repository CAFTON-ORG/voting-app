# 9. Multi-tenancy model

Status: **Accepted** (carried over from booking-saas, 2026-11-27).

Shared database, shared schema.

1. Every tenant table has `organization_id`, composite keys `(organization_id, id)` and composite foreign keys, so a
   row can never point into another organization.
2. Two layers: repositories that take a tenant context (a lint rule blocks the raw client), and row level security under
   the `voting_app` role, which cannot bypass it. `app.organization_id` is set per transaction.
3. One person can belong to several organizations (`memberships`).
4. Public visitors look an organization or event up by its address (`app.public_slug`), then work inside that one
   organization.
5. Every repository function has a two-organization test (`*.isolation.test.ts`); a guard test fails otherwise.
