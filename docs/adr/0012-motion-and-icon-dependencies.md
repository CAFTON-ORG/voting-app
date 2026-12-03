# 0012: Two dependencies for the redesign: `motion` and `@phosphor-icons/react`

Status: accepted

## Context

The marketing site, the business website and the booking page are meant to feel finished and modern. That needs a small
amount of motion (content rising into view, a menu panel opening, a slow drift behind the hero) and filled icons in the
dashboard navigation. The project rule is to add a dependency only with a written reason.

## Decision

- **`motion`** (the current name of Framer Motion) for scroll reveals, entrance and hover motion, and the animated menu
  panel. It is used through one small set of components (`components/shared/reveal.tsx`, `components/marketing/motion.tsx`)
  and one hook (`hooks/use-quiet-motion.ts`) that turns it all off for people who ask for less motion, in the browser or in
  the display settings. Pure CSS could do the scroll reveal, but not the exit animation of the menu or the controls that
  start from what is on screen, and one library keeps every animation honouring the same preference.
- **`@phosphor-icons/react`** for the filled navigation icons only. The icon set already in use (Lucide) has outline icons
  only. Everything else stays on Lucide.

## Consequences

- Motion is never required to read or use a page: content is visible before the page has hydrated and with scripts off.
- Both packages are client-side only; neither is imported on the server except through client components.
- Removing either later means changing the files above and the navigation icons, nothing else.
