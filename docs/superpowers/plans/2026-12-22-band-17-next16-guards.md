# BAND-17 Next 16 and Transitional Guards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner approved Q1–Q5 as proposed (2026-12-22).

**Goal:** Make the transitional frontend safe to serve (no admin routes, no executable user HTML, no flashcard 500) and move it to Next 16 without changing its design.

**Architecture:** Fix the three defects on Next 15 first, each pinned by a test, then upgrade. The smoke test runs against the built standalone server, so anything that turns red after the upgrade is an upgrade regression.

**Tech Stack:** Next 16.5.3, React 19.3.1, ESLint 9, TypeScript 5, dompurify 3.5.2, Vitest 5.0.0 (same as `auth/`), jsdom (dev only), Bun 1.4.5.

**Spec:** `docs/superpowers/specs/2026-12-22-band-17-next16-guards-design.md`

## Global Constraints

- Branch `feature/band-17-next16-guards`, one PR, atomic English commits with the Co-Authored-By line. Push to `origin` only when the owner asks. Never merge.
- Paths are relative to `frontend/` unless they start with `docs/` or `.github/`.
- No visual redesign and no component deletion (ADR-011 F7). No proxy, OpenAPI or i18n work (BAND-18).
- Keep ESLint 9 and TypeScript 5. No `isomorphic-dompurify`.
- HTML fixtures are hand-written. Never commit crawled exam content.
- `lint`, `check-types` and `build` are green at every commit.

## Review Focus

1. Hard reload of `/flashcard/{id}/memorize` or `/test`: shows the missing-deck message, no crash on `null` (Task 1).
2. Corrupt JSON under `deck:{id}`: treated as missing (Task 1).
3. RSC request to `/admin/users`: 404, not a payload (Task 2).
4. `sanitizeHtml` without a DOM: empty string, never the input (Task 3).
5. Blog text colour set in the editor survives while other CSS is removed (Task 3).

---

### Task 1: Flashcard pages render on the server

**Files:**
- Create: `tests/smoke.ts`, `vitest.config.ts`, `src/hooks/use-stored-deck.ts`, `src/hooks/use-stored-deck.test.ts`, `src/app/flashcard/missing-deck.tsx`
- Modify: `package.json`, `src/app/flashcard/[id]/{page,edit/page,learn/page,memorize/page,test/page}.tsx`

**Interfaces:**
- Produces: `useStoredDeck(id: string): DeckCard | null`, `parseDeck(raw: string | null): DeckCard | null`, `<MissingDeck />`, scripts `test` (`vitest run`) and `test:smoke` (`bun tests/smoke.ts`).

- [ ] **Step 1:** Add dev dependencies `vitest@5.0.0` and `jsdom`. In `vitest.config.ts` map `@` to `./src` and include `src/**/*.test.{ts,tsx}`.
- [ ] **Step 2:** Write `tests/smoke.ts`. With `SMOKE_URL` set, test that server. Otherwise start `bun .next/standalone/server.js` through `node:child_process` on a free port with `HOSTNAME=127.0.0.1`, poll until ready (30 s limit) and kill it in `finally`. Run the checks concurrently, print each failure, exit 1 if there is any. Build the route list from `src/app/**/page.tsx`, skipping folders that start with `_` and filling dynamic segments (`[skill]` = `reading`, others = `x`), so new pages are covered. Checks at this step:

```ts
// every route from the page list: status 200
// the list has more than 30 routes (guards against an empty scan)
// GET /payment/success?plan=SmokePlan&reference=SMOKE-42 : 200, body has both values
```

- [ ] **Step 3:** Run `bun run build && bun run test:smoke`. Expected: only `/flashcard/x` and its `edit`, `learn`, `memorize` and `test` pages fail, with 500. This matches the 2026-12-22 baseline (40 routes, 35 return 200).
- [ ] **Step 4:** Write `use-stored-deck.test.ts` and watch it fail:

```ts
expect(parseDeck(null)).toBeNull();
expect(parseDeck('{broken')).toBeNull();
expect(parseDeck('{"id":"1"}')).toBeNull(); // cards is not an array
expect(parseDeck(JSON.stringify(deck))).toEqual(deck);
```

- [ ] **Step 5:** Implement the hook with `useSyncExternalStore` (no-op subscribe, server snapshot `null`). The client snapshot is the raw string, parsed in `useMemo`, so the reference stays stable.
- [ ] **Step 6:** Use it in all five pages. When the deck is `null`, return `<MissingDeck />`: "This deck is not available on this device." and a link "Back to flashcards" to `/flashcard`. Call every hook before that early return. In `edit`, returning early also prevents saving a blank form over a deck. Keep its optional `password` with a type intersection. Remove `console.log(deckCard)` from `test`.
- [ ] **Step 7:** Run `bun run test && bun run build && bun run test:smoke`. Expected: all pass.
- [ ] **Step 8:** Commit: `fix(frontend): render flashcard pages without browser storage (BAND-17)`

### Task 2: Take the admin area out of routing

**Files:**
- Rename: `src/app/admin/` to `src/app/_admin/`
- Modify: `src/lib/service/auth/api.ts:152-156`, `tests/smoke.ts`

- [ ] **Step 1:** Add smoke checks for `/admin`, `/admin/dashboard`, `/admin/users`, `/admin/blog`, `/admin/flashcard`, `/admin/room`, `/admin/dictation`. Each returns 404, both plain and with header `RSC: 1`. Run them. Expected: 200, so they fail.
- [ ] **Step 2:** `git mv src/app/admin src/app/_admin`. Add one comment at the top of `_admin/layout.tsx`: routing is off until BAND-19 can verify roles.
- [ ] **Step 3:** Replace the role branch after login with `router.push('/')`.
- [ ] **Step 4:** Run `rm -rf .next && bun run check-types && bun run build && bun run test:smoke`. Expected: pass, and the build route list has no `/admin`.
- [ ] **Step 5:** Commit: `fix(frontend): disable admin routes until roles can be verified (BAND-17)`

### Task 3: Sanitize user HTML

**Files:**
- Create: `src/lib/sanitize-html.ts`, `src/lib/sanitize-html.test.ts` (`// @vitest-environment jsdom`), `src/lib/sanitize-html.node.test.ts`, `src/components/safe-html.tsx`
- Modify: `src/app/blog/[id]/page.tsx:237`, `src/components/reading-passage.tsx:181`, `src/components/audio-player.tsx:287`, `src/app/test/[skill]/[id]/do/audio-player.tsx:287`, `src/app/test/[skill]/[id]/do/writing-editor.tsx:94,260`, `eslint.config.mjs`

**Interfaces:**
- Produces: `sanitizeHtml(html: string): string`, `<SafeHtml html={string} className?={string} />` (renders a `div`).

- [ ] **Step 1:** Add dependency `dompurify@3.5.2`. Write the tests and watch them fail:

```ts
// jsdom: none of these leaves active content
'<script>alert(1)</script>'            // ''
'<img src=x onerror=alert(1)>'         // no onerror
'<a href="javascript:alert(1)">x</a>'  // no href
'<svg onload=alert(1)></svg><iframe src="//e.test"></iframe>' // ''
'<form action="//e.test"><input name=p></form>'  // no form, no input
'<a class="fixed inset-0" id="x" href="https://e.test">x</a>' // href only
'<p style="position:fixed;color:red">x</p>'      // style is exactly "color: red"
'<p style="color:url(//e.test)">x</p>'           // no style
// kept
'<span style="color: var(--mt-accent-bold-blue)">x</span>'
'<span style="color: hsl(var(--foreground))">x</span>'
'<table><tbody><tr><td colspan="2">1</td></tr></tbody></table>'
'<img src="data:image/png;base64,AAAA" alt="a">'
// node environment
expect(sanitizeHtml('<b>x</b>')).toBe('');
```

- [ ] **Step 2:** Implement `sanitizeHtml`:
  - Return `''` unless `DOMPurify.isSupported`. Register the hook only when supported, because `addHook` does not exist without a DOM.
  - `ALLOWED_TAGS`: `p br hr h1 h2 h3 h4 h5 h6 strong b em i u s code pre blockquote ul ol li a img span div table caption colgroup col thead tbody tfoot tr th td sub sup mark figure figcaption`.
  - `ALLOWED_ATTR`: `href target rel src alt title width height colspan rowspan start style`. Set `ALLOW_DATA_ATTR` and `ALLOW_ARIA_ATTR` to `false`.
  - `uponSanitizeAttribute` hook for `style`: keep only the `color` declaration, and only if its value matches the pattern below. Otherwise drop the attribute.

```ts
/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/]+\)|var\(--[\w-]+\)|hsl\(var\(--[\w-]+\)\))$/i
```

- [ ] **Step 3:** Implement `SafeHtml` as a client component. Render empty on the server and during hydration through `useSyncExternalStore`, then the memoized sanitized HTML. React does not repair mismatched `dangerouslySetInnerHTML`.
- [ ] **Step 4:** Replace the six sinks and keep their `className`. In `reading-passage.tsx` leave `cleanMetadata` alone: it splits on class names, so sanitizing happens after it.
- [ ] **Step 5:** Set `react/no-danger` to `error`, off only for `src/components/safe-html.tsx` and `src/components/ui/chart.tsx`. Run `bun run lint`. Expected: no `no-danger` errors.
- [ ] **Step 6:** Run `bun run test && bun run check-types && bun run build && bun run test:smoke`. Expected: pass.
- [ ] **Step 7:** Commit: `fix(frontend): sanitize user HTML with an allowlist (BAND-17)`

### Task 4: Run lint through the ESLint CLI

This lands before the upgrade because Next 16 removes `next lint`.

**Files:** `package.json`, `eslint.config.mjs`

- [ ] **Step 1:** Set `lint` to `eslint .` and `lint:fix` to `eslint . --fix`. Keep `eslint-config-next` 15 for now.
- [ ] **Step 2:** Run `bun run lint`. Expected: 0 errors. The CLI also covers files `next lint` skipped, so fix any errors there.
- [ ] **Step 3:** Commit: `build(frontend): run ESLint directly instead of next lint (BAND-17)`

### Task 5: Upgrade to Next 16

**Files:** `package.json`, `bun.lock`, `next.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `src/app/payment/success/page.tsx`

- [ ] **Step 1:** Install `next@16.5.3 react@19.3.1 react-dom@19.3.1`, and dev `eslint-config-next@16.5.3 @types/react@latest @types/react-dom@latest`. Remove `--turbopack` from `dev` and `build`.
- [ ] **Step 2:** Run `bun run build && bun run test:smoke`. Expected: `/payment/success` fails, either as a build type error or as a smoke failure because it renders defaults. Make the page `async`, type `searchParams` as a `Promise` and await it. Run both again. Expected: pass.
- [ ] **Step 3:** In `next.config.ts` remove `images.domains` and add `qualities: [75, 85, 90, 100]`.
- [ ] **Step 4:** Commit the `tsconfig.json` changes that `next build` writes.
- [ ] **Step 5:** Replace `FlatCompat` with `defineConfig([...nextVitals, ...nextTs, globalIgnores([...])])` from `eslint-config-next/core-web-vitals` and `/typescript`. Keep the `react/no-danger` rule. Remove `@eslint/eslintrc`.
- [ ] **Step 6:** Run `bunx eslint . -f json` and count errors per rule for the PR. Set only the `react-hooks/*` rules that report errors to `warn`, with one comment: legacy UI, restore to error as screens are replaced. Fix those rules in files this branch touched. Fix errors from any other rule.
- [ ] **Step 7:** Run `rm -rf .next && bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke`. Expected: pass.
- [ ] **Step 8:** Run `bun audit`. Expected: none of the `next` advisories reported for 15.5.7 remain. Record any new one and the totals.
- [ ] **Step 9:** Commit in two parts: `build(frontend): upgrade to Next 16 and React 19.3 (BAND-17)`, then `build(frontend): adopt the Next 16 ESLint config (BAND-17)`. If the first is not lint-green alone, squash them.

### Task 6: CI, docs and evidence

**Files:** `.github/workflows/ci.yml`, `README.md`, `docs/adr/011-web.md`, `docs/adr/README.md`

- [ ] **Step 1:** In the `frontend` CI job add `bun run test` before the build and `bun run test:smoke` after it.
- [ ] **Step 2:** Measure two consecutive builds with and without a kept `.next/cache`. Add an `actions/cache` step only if the saving is larger than the restore and save time. Put the numbers in the PR either way.
- [ ] **Step 3:** Build the image and test what ships. Expected: smoke passes.

```bash
docker build -t bandup-frontend:band-17 .
docker run --rm -d --name band17-smoke -p 127.0.0.1:31705:3000 bandup-frontend:band-17
SMOKE_URL=http://127.0.0.1:31705 bun run test:smoke; docker stop band17-smoke
```

- [ ] **Step 4:** Run `bun run dev -p 31705` and check in a browser: the landing page and login look unchanged, images load, and there are no hydration errors. For the deck, open `/flashcard/x`, set a hand-written `deck:x` in the console, click "Back to flashcards", then press browser Back. A reload would clear it. Confirm the deck and its child pages render.
- [ ] **Step 5:** ADR-011: mark F2 and F8 Accepted (BAND-17), F3–F7 still Proposed, and note that admin is off until BAND-19. Update its row in `docs/adr/README.md`. In the frontend README document `test`, `test:smoke` and the disabled admin area. Check links and paths.
- [ ] **Step 6:** Commit: `ci(frontend): run unit and smoke tests (BAND-17)` and `docs(frontend): record the BAND-17 decisions (BAND-17)`.
- [ ] **Step 7:** Report to the owner with command output, lint counts, limitations and follow-ups: BAND-19 restores admin behind roles, BAND-21 and BAND-29 sanitize on write, BAND-25 loads decks from the API. Wait for the owner before pushing or opening the PR.
