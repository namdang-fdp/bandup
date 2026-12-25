# BAND-78 Personal page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Turn `/account` into a private personal page, move the forms to Settings, and let learners change their picture.

**Architecture:** The page in `src/app/` composes parts of identity, practice and vocabulary; each part calls its own API. The avatar follows the upload flow of `TestDraftServiceImpl`: signed form, promote outside the transaction, delete the old object after commit.

**Tech Stack:** Spring Boot 4, MapStruct, MinIO; Next.js 16, TanStack Query, Radix.

**Spec:** [design](../specs/2026-12-25-band-78-personal-page-design.md)

## Global Constraints

- Only the owner of the account sees the page and the picture.
- JPEG only on the server, at most 1 MB; the browser sends a 512 px square.
- `/account/security` and `/account/goal` keep working; auth is not changed.
- No migration, no endpoint that joins modules, no placeholder for streaks or badges.
- Upload keys, signed URLs and form fields never reach a log.

## Review Focus

- A profile read again gives a new signed link: the picture must not flicker or loop (Task 4).
- A link that expired: the drawn face shows and the profile is read once (Task 4).
- A file that is no picture: a message, and nothing is sent (Task 4).
- An attempt waiting for its grade still counts as handed in (Task 1).
- A new account: invitations, no row of zeros (Task 2).

## Tasks

### Task 1: Several statuses in the attempt list, and the day someone joined

**Files:** `ListAttemptsRequest`, `AttemptRepository`, `AttemptServiceImpl`, `ProfileResponse`, `ProfileMapper`; tests `AttemptHistoryTest`, `ProfileTest`, `OpenApiSpecTest`; Bruno, `openapi.json`, `schema.d.ts`.

**Produces:** `GET /attempts?status=SUBMITTED&status=GRADED`; `ProfileResponse.joinedAt: Instant`.

- [ ] Test: two statuses give the attempts of both, one status behaves as before, an unknown one gives 400.
- [ ] Test: `joinedAt` equals `identity.app_user.created_at`.
- [ ] Implement, regenerate the API types, commit.

### Task 2: Personal page

**Files:** create `identity/components/{personal-page,goal-card}.tsx`, `practice/components/{attempt-count,recent-attempts}.tsx`, `vocabulary/components/word-count.tsx`, `src/components/stat-tile.tsx`; modify `account/page.tsx`, `attempt-history.tsx`, messages.

**Produces:** `PersonalPage({ results, children })`, `GoalCard()`, `StatTile({ href, icon, value, text })`.

- [ ] Test: counts come from `meta.total` and from the sum of `knownCount`; an empty account sees two invitations and no zero.
- [ ] Test: one part that fails leaves the others and can be tried again.
- [ ] Implement, commit.

### Task 3: Settings

**Files:** create `account/settings/page.tsx`, `identity/components/settings-tabs.tsx`; modify `profile-form.tsx`, `security.tsx`, `workspace-sidebar.tsx`, messages.

- [ ] Test: the menu holds the personal page, settings, the other language and sign out; settings is current on `/account/security` too.
- [ ] Test: saving a name still sends the newest goal.
- [ ] Implement, commit.

### Task 4: Avatar

**Backend files:** `ProfileController`, `ProfileService(Impl)`, `ProfileMapper`, `AppUser`, new `SaveAvatarRequest(uploadKey)` and `AvatarUploadResponse(key, url, fields, expiresAt)`; new `AvatarTest`.

**Frontend files:** create `src/lib/api/storage.ts` with `sendToStorage(form, file, { signal, onProgress })` (moved out of `use-upload.ts`), `identity/components/{user-avatar,avatar-button}.tsx`, `identity/utils/square.ts`; modify the sidebar, the personal page and the privacy page in both languages.

- [ ] Test (backend): attach, replace deletes the old object, delete, another user's key 403, a missing key 404 keeps the current picture, too large 400, no session 401.
- [ ] Test (frontend): the order form, storage, save; removing; the two link cases above.
- [ ] Implement, commit.

### Task 5: Prove it

- [ ] `sh mvnw verify`, `check-types`, `lint`, all of vitest, `build`, `test:smoke`.
- [ ] Real browser: vi and en, 390 px, keyboard, a new account and one with data.
