# Agent guide

## Voting SaaS rules

A multi-tenant online voting platform, a modular monolith on the booking-saas architecture. Read
`docs/adr/0009-multi-tenancy.md`, `0011` and `0013` before structural work.

- Every tenant table has `organization_id`, an RLS policy and composite FKs.
- Data access only through `src/features/<m>/repository` with a tenant context. Actions never use the raw client.
- Every mutation: permission check, Zod parse, transaction, audit event, revalidate.
- Voting integrity lives in the database (`cast_ballot`, unique keys, triggers). Never trust the client about
  eligibility, timing or completeness.
- Never add a column, log or query that connects a participation to a ballot. Never show per-choice counts while open.
- New functions and tables are closed to every role until granted to `voting_app` by name.
- Business rules are pure functions in `rules/` with unit tests.
- Never edit an applied migration; add a new one.
- Add a dependency only with a written reason. No new services without an ADR.
- Run `pnpm verify` before claiming done. Do not commit, deploy or run destructive commands without approval.

## UI standards (this product's own identity; components and patterns are shared with booking-saas)

- **Identity, "ink":** black on white, as the first voting app was, made quiet and premium: a near-white page, white cards drawn with a hairline and a faint lift (`shadow-card`), near-black for actions, a light sidebar, `--radius` 0.75rem. Never a heavy edge: borders are 1px in the `border` tone, selection is a 1px ring, never `border-2`/`ring-2` (focus rings excepted). An organization's own pages use its theme (`config/themes.ts`, Black by default).
- **Type:** Geist for everything, with titles (`h1`, `.font-display`) heavier and tightened (-0.025em); Geist Mono for codes and receipts. A typeface chosen in Settings replaces both.
- **Cards:** the shared `Card` with `CardHeader`, `CardContent` and `CardFooter`. No colored stripes on an edge, no stacked-paper offsets, no color blocks, no boxes inside a card, no oversized numbers.
- **No decoration without meaning:** no gradients, glows, blurred shapes, glass, texture or pulsing dots; no per-category rainbow colors. The one exception is the dark bands of public pages: a banner without a photo (`Cover`) and the footers (`FooterLight`) carry a soft light and a fading grid, as the booking sites do. Nowhere else. Color means state (`StatusBadge`), the one accent, or an organization's own theme (`config/themes.ts`). Structure comes from spacing and hairlines.
- **Never hard-code colors in a screen;** use token classes (`globals.css`). Emails, icons and `global-error.tsx` are the exceptions, since they cannot read tokens.
- **Event editor** (`(editor)` route, same layout as booking's page editor): step rail, a settings column and a live voter preview in a desktop or phone frame (`DeviceFrame`). The column can be dragged wider or the preview hidden; below `lg` it is an Edit/Preview switch. Anything shown in the preview sizes by its container, never the screen.
- **Shell:** one screen tall (`h-dvh overflow-hidden`); `MainScroll` is the only scroll area. Sidebar, top bar, drawer, breadcrumbs and ⌘K palette all read `config/navigation.ts` and hide what the role may not open.
- **Forms:** every text control is `TextField` / `TextAreaField` / `SelectField` / `PasswordField` (label above, hint and error below, wired for assistive tech). Never native pickers: dates and times are `DateTimeField` (shadcn Calendar plus a searchable time list, as in the first app), long lists are a Popover + Command combobox. No floating labels. A form's primary button is the card's last element; a long form puts actions in the right rail.
- **Status:** colors only through `StatusBadge` tones (`STATE_DISPLAY` for events). The label always carries the meaning; color is never the only signal.
- **Lists lead with who or what it is about:** people are `Person` (avatar plus name), things are `IconTile` rows. Never draw an initials circle by hand.
- **Avatars:** always `Person` / `UserAvatar`, never hand-drawn. Sizes: `xs` 20px (dense inline), `sm` 24px (table rows), `default` 32px (menus), `lg` 40px (list rows and cards), `xl` 56px (profile headers). Show the Google photo when there is one, initials otherwise.
- **Empty states:** use `EmptyState` (`compact` inside a card) with a title, a line on what goes here, and the button when someone can act.
- **Cards:** a title and a one-line description in `CardHeader`; buttons go in the body or `CardAction`. Two-column pages stack until `xl` (the 256px sidebar leaves little room before that).
- **Public pages** (voting, sign-in) use the open layouts (`PublicShell`, `AuthShell`): no dashboard chrome, mobile first, large buttons.
- **Accessibility:** older people are a core audience. Everything is sized in rem so the text-size choice (Settings panel, `A11yMenu`, 14 to 24 px) scales the whole screen; never fix a size in px for text or controls. Secondary text keeps 4.5:1 contrast or better, every control works by keyboard with a visible focus ring, motion respects reduce-motion, and a message that matters (an error, a saved change) is a toast that stays 8 seconds and can be closed. Aim for WCAG 2.2 AA.
- **Copy:** say only what is true today, above all about ballot secrecy (ADR 0013). No invented customers, quotes, logos or prices on the marketing site.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
