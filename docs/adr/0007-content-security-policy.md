# Content-Security-Policy with a per-request nonce

## What it is

A Content-Security-Policy (CSP) is a response header that tells the browser exactly
where scripts, styles, images and connections may come from. If an attacker manages
to inject a `<script>` into a page (cross-site scripting, XSS), a browser enforcing a
strict CSP refuses to run it, because it is not on the list. It is the strongest
defence in depth against XSS that a web app can add.

A **nonce** is a random value generated for every request. It goes into the header
(`script-src 'nonce-abc123'`) and onto the page's own `<script>` tags. The browser runs
only scripts that carry the matching nonce. An injected script cannot know it, so it
cannot run. `'strict-dynamic'` then lets those trusted scripts load the chunks they need.

## What the template does

- `src/proxy.ts` generates a nonce per request, builds the policy with
  `lib/csp.ts`, and sets it on the request (so Next.js stamps its own scripts) and the
  response. `x-nonce` hands the value to `app/layout.tsx`, which passes it to the theme
  script.
- The policy: `default-src 'self'`; scripts only by nonce + `strict-dynamic`; styles
  `'self'` + inline (UI libraries position popovers with style attributes); images
  `'self' blob: data:`; `connect-src 'self'`; `object-src 'none'`; `base-uri 'self'`;
  `form-action 'self'`; `frame-ancestors 'none'`; `upgrade-insecure-requests` in production.
- **Modes** (`CSP` env): `enforce` (the default in production), `report-only` (the browser
  logs violations but blocks nothing — use it to adopt the policy safely) and `off` (the
  default in development, where React needs `eval`).
- An e2e test loads the main pages in a production build and fails on any CSP violation.

## The trade-off

Nonces only work on pages rendered **per request**. Pages built ahead of time at build
time cannot contain a nonce. So with the policy on, every page — including the landing
page — is rendered on demand instead of served as a static file. That costs some speed
and CDN cacheability. If that matters more to you than strict script control (for example
a mostly static marketing site), either set `CSP=report-only`/`off`, or exclude the
marketing routes in `proxy.ts`'s matcher and keep a looser header for them.

## When you add things

Anything the browser must load from another origin has to be allowed on purpose:

- Analytics or a chat widget: add its origin to `script-src` (with the nonce on the
  `<Script nonce={nonce}>` tag) and `connect-src`.
- A separate API called from the browser: add it to `connect-src`.
- Images from a CDN: add it to `img-src`. Embedded video or maps: add `frame-src`.

Use `CSP=report-only` first, read the console, then enforce.
