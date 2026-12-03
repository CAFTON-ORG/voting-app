# Base UI + shadcn `base-nova` for UI primitives

`src/components/ui/` is generated with the shadcn CLI using the `base-nova` style, which builds on `@base-ui/react` rather than Radix. `components.json` is set to `rsc: true`, `style: base-nova`, `baseColor: neutral`. New primitives must be added the same way (`pnpm dlx shadcn@latest add <name>`) so the set stays internally consistent.

## Considered options

- **Radix + shadcn `new-york`** — the more common default. Rejected to keep one primitive library; Base UI is where shadcn's newer work is going and its API (the `render` prop, `data-*` state) is what the rest of this codebase assumes.

## Why Nova

Nova is the shadcn style aimed at dashboards and admin panels: tighter padding, a modest radius (`rounded-lg`) and denser controls, which suits the tables, forms and app shell this template ships. Alternatives: Vega (the classic default, roomier) and Rhea/Luma/Maia (softer, rounder, more consumer-facing). To change style, set `style` in `components.json` and re-add the primitives with `shadcn add <names> -o`; then re-apply the one local tweak in `button.tsx` (`nativeButton`, see ADR 0006) and check that imports still read `@/lib/utils` (the CLI has rewritten them to `cn` before).

## Consequences

- Component APIs differ from Radix-based shadcn snippets found online — e.g. `Trigger` takes `render={<Button />}` instead of `asChild`, `Select` uses `onValueChange` with Base UI semantics. Adapt copied code accordingly.
- No `Form` primitive ships in `base-nova`. Forms use `react-hook-form` directly with a label + primitive + a manual error `<p>` (see `features/auth`, which uses the shared `FloatingLabelInput`).
- The template keeps only the primitives it uses (`button`, `input`, `card`, `avatar`, `dropdown-menu`, `sheet`, `sonner`, `spinner`). Add more with the CLI as features need them.
