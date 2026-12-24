# Privacy page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public `/privacy` page in Vietnamese and English, linked from the home footer and the sign-in and sign-up screens.

**Architecture:** The whole text is one `privacy` namespace in the message files. A server component in `features/legal/` draws a list of sections with `t.raw`, so BAND-63 can reuse it with other messages.

**Tech Stack:** Next.js 16, next-intl, shadcn `Table`, Vitest, the existing smoke test.

**Spec:** [design](../specs/2026-12-24-band-51-privacy-page-design.md)

## Global Constraints

- Vietnamese is the default and the English text follows it sentence by sentence.
- The page says only what runs today. The one exception is the deletion deadlines the law requires: 2 working days to answer, 20 days to delete.
- Contact: `Đặng Phương Nam` in the text, `namdangcoder@gmail.com` defined once in `config/site.ts`.
- The deletion section has `id="delete-data"` in both languages.
- Indexable, readable signed out. No new dependency.

## Review Focus

- A phone 360 px wide: the two-column tables wrap and the page does not scroll sideways.
- Keyboard only: every link and the language button can be reached and shows focus.
- A link straight to `/privacy#delete-data` lands on the deletion section.
- A visitor on sign-up opens the policy without losing what they typed: the link opens a new tab.
- A signed-in visitor changes language on the page: the choice is saved like anywhere else.

---

### Task 1: Page and text

**Files:**
- Create: `frontend/src/features/legal/components/policy-page.tsx`, `frontend/src/app/(public)/privacy/page.tsx`
- Modify: `frontend/messages/vi.json`, `frontend/messages/en.json`, `frontend/src/config/site.ts`, `frontend/src/app/layout.tsx` (keep `privacy` out of the client bundle, like `landing`)
- Test: `frontend/tests/unit/features/legal/policy-page.test.tsx`, `frontend/tests/smoke.ts`

**Interfaces:**
- Produces: `PolicyPage({ language }: { language: ReactNode })`; `site.email: string`; messages `privacy.{title, description, updated, summaryLabel, summary, sections}` where a section is `{ title, id?, text?: string[], table?: { head: [string, string], rows: [string, string][] }, list?: string[], steps?: string[], after?: string[] }` and `{email}` marks where the contact link goes.

- [ ] Write the unit test: every section title is a level 2 heading, the deletion section has `id="delete-data"`, each `{email}` becomes a `mailto:` link and no `{email}` is left. Run it, expect failure.
- [ ] Add smoke checks: `/privacy` in `vi` and `en` contains its `<title>`, meta description, `id="delete-data"` and `namdangcoder@gmail.com`, and has no `noindex`.
- [ ] Write the component, the route (metadata with canonical `/privacy`) and both texts.
- [ ] Run `bun run test`, expect pass. Commit.

### Task 2: Links

**Files:**
- Modify: `frontend/src/features/marketing/components/ending.tsx`, `frontend/src/features/identity/components/auth-shell.tsx`, both message files, `frontend/tests/smoke.ts`, `frontend/README.md`

**Interfaces:**
- Consumes: the `/privacy` route. Messages `landing.footer.privacy`, `identity.privacyLink`.

- [ ] Add smoke checks: `/`, `/auth/login` and `/auth/register` contain `href="/privacy"`.
- [ ] Add the footer link and the link under the auth form (`target="_blank"`).
- [ ] Note in `frontend/README.md` that the policy must change in the same pull request as what it describes.
- [ ] Run `bun run lint`, `check-types`, `test`, `build`, `test:smoke`, expect all green. Commit.

### Task 3: Look at it

- [ ] Run the dev server on port 35109 and check in a real browser: 360 px and desktop, `vi` and `en`, keyboard, the anchor. Fix what fails, then stop the server.
