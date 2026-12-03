# Dashboard and marketing standards

The template ships a complete admin shell and a landing page so a new project
starts from conventions, not a blank screen. This ADR records what is in them and
the rules new pages must follow.

## The dashboard shell

| Piece             | Where                                   | Notes                                                                                                       |
| ----------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Sidebar           | `components/layout/sidebar.tsx`         | Desktop only; collapses to an icon rail; grouped links with an unread badge                                 |
| Mobile drawer     | `components/layout/mobile-nav.tsx`      | Same navigation in a sheet, below `md`; closes on navigation                                                |
| App bar           | `components/layout/app-bar.tsx`         | Sticky: menu (phones), breadcrumbs, command palette, theme, notifications                                   |
| Command palette   | `components/layout/command-palette.tsx` | ⌘K / Ctrl+K: pages, projects, theme, sign out; links to the search page                                     |
| Breadcrumbs       | `components/layout/breadcrumbs.tsx`     | Derived from the URL and `config/navigation.ts`; only the current page shows on phones                      |
| Notifications     | `features/notifications`                | Bell with unread badge and popover, full page with All/Unread tabs, optimistic mark-as-read                 |
| Search            | `features/search`, `/search`            | Pages, projects and notifications; query lives in `?q=`                                                     |
| Settings          | `features/settings`                     | Profile form, appearance (light/dark/system), notification preferences                                      |
| Navigation config | `config/navigation.ts`                  | **One list** drives the sidebar, drawer, breadcrumbs and palette. Add a page here and it appears everywhere |

## Data tables (`components/data-table`)

A generic, accessible table you compose per feature (see `features/projects`):
`DataTable` (sortable headers with `aria-sort`, row selection, skeleton / empty /
fetching states), `DataTableToolbar` (debounced search + filters + clear),
`DataTablePagination` (range summary, rows per page, numbered pages with ellipses,
"Page x of y" on phones) and `useTableParams`.

- **The URL is the state.** `?q=&status=&sort=&dir=&page=&pageSize=` is parsed and
  sanitised by `lib/table-params.ts`; unknown values are ignored, defaults are
  omitted. Views can be bookmarked, shared and survive reload and Back.
- **Filtering and paging belong on the server.** The service takes the same
  `TableParams` and returns a `Page<T>`; `projects.query.ts` is the reference
  implementation and the spec for a real endpoint.
- Changing the search or a filter returns to page 1; the previous page stays on
  screen while the next loads (`keepPreviousData`).
- **Responsive:** columns declare `hideBelow`; secondary info folds into the first
  column on phones; the table scrolls sideways as a last resort.
- Destructive actions go through `ConfirmDialog`; bulk actions appear in a bar when
  rows are selected.

## Rules for every page

1. **Four states, always:** loading (skeleton the same shape as the content),
   empty (say what is missing and what to do), error (message plus retry) and
   data. `EmptyState` and `Skeleton` exist for this.
2. **Titles:** export `metadata.title` from the route (server component); keep
   session-dependent UI in the feature.
3. **Mobile first:** controls are at least 40px tall, nothing overflows at 360px,
   and the page works with touch and keyboard alone.
4. **Accessible by default:** one `h1` per page, labelled landmarks, icon-only
   buttons have an `aria-label`, status is never colour alone, errors use
   `role="alert"`, live regions for async result counts.
5. **Dates and numbers** go through `lib/format.ts`, never inline `toLocale…`.
6. **Never hard-code the product name** (`siteConfig`, `<Brand />`).

## Demo data

The projects, notifications and search features read from `*.service.ts` files
backed by in-memory fixtures, because the template ships no matching API. Each
service documents the REST call that replaces it. Replace the service body, delete
the fixtures, and the hooks, components and pages need no change. Notifications
poll every minute; replace with a push channel when you have one.

## The landing page

`app/(marketing)` is static: header (anchors, theme, session-aware CTA, mobile
sheet), hero with a markup-only product preview, logo strip, features, how it
works, pricing, testimonials, FAQ (native `<details>`), final CTA, footer, plus
placeholder `/privacy` and `/terms`. **All copy is in `config/marketing.ts`.**
Only the header's session buttons are a client island. Legal text is placeholder
and must be replaced before launch.

## Consequences

- Reaching for a charting library, a data-grid library or a form library is a
  deliberate choice: `BarChart` and `DataTable` cover the common cases without
  dependencies, and are small enough to replace.
- `components/ui/button.tsx` defaults `nativeButton` to `false` when `render` is
  given (e.g. `render={<Link />}`), because Base UI otherwise warns on every such
  call. It is the one intentional edit to a generated primitive.
- `components/ui/command.tsx`'s `CommandDialog` does not wrap its children in
  `<Command>`; the caller must (the palette does), or cmdk throws.
