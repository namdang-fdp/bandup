# BAND-160 UI shelves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (the owner asked to run it at once, in this session).

**Goal:** Mock exams, Listening, Speaking and Ideas each show one "do this next" card and rows of content below, like Practice.

**Architecture:** One `SuggestionCard` taken out of `Today`, the existing `Shelf`, and one `CoverCard`. "See all" is a query parameter that shows the grid or list that exists. Four additive API parameters, no migration.

**Tech Stack:** Next.js, TanStack Query, next-intl, shadcn; Spring Boot 4, JPA.

**Spec:** `docs/superpowers/specs/2027-01-01-band-160-ui-shelves-design.md`

## Global Constraints

- API changes only add; the previous frontend and backend keep working with the new ones (BAND-133).
- Every new text is in `messages/vi.json` and `en.json`, and its namespace is in the page's `<Texts names>`.
- No explaining text on screens. A note on a card only states real data.
- No full suites or builds locally; targeted vitest files and `check-types` only, CI does the rest.
- English commit messages ending with the Co-Authored-By line.

## Review Focus

- No data yet (new learner): every screen still offers one thing to start.
- A closed feature (speaking room off, ideas off): no button that cannot work.
- A trial learner: no "all three parts".
- Titles that do not match "… – Test N": the test still shows.
- Old backend during a release: `skill=SPEAKING` is ignored, so the client filters by skill.

### Task 1: API parameters

**Files:** `ListAttemptsRequest`, `AttemptRepository.findMine`, `AttemptServiceImpl.list`; `ListClipsRequest`, `ClipRepository`, `ListeningServiceImpl.list`; `ListPartsRequest`, `ExamTestRepository`, `TestCatalogService(Impl).parts`, `TestController.parts`; `openapi.json`, `schema.d.ts`, `bruno/`.

**Interfaces produced:** `GET /attempts?mode=AttemptMode`; `GET /listening/clips?practised=true` (only clips I practised, latest first); `findOpen` orders `publishedAt DESC, sourceId DESC, partCode, id DESC`; `GET /tests/parts?examCode=&skill=SPEAKING` (speaking sections only, else as before).

**Tests:** `AttemptHistoryTest` (mode filters), `ListeningTest` (practised order, part order), `TestPartsTest` (speaking parts).

### Task 2: shared pieces

**Files:** create `components/suggestion-card.tsx`, `components/cover-card.tsx`; modify `features/practice/components/practice-all.tsx`.

**Interfaces produced:**
- `SuggestionCard({ heading, art, title, meta, note?, action, another?: () => void, anotherText? })`; `art` fills the left half, `action` is a node.
- `CoverCard({ art, pill?, badge?, title, lines, href?, onClick? })`.

**Tests:** `practice.test.tsx` stays green.

### Task 3: Ideas

**Files:** `vocabulary/components/ideas.tsx`, new `idea-shelves.tsx`; move `ideas/questions/[id]/page.tsx` out of `(menu)`; `idea-write.tsx` gets its own header with a way back.

**Behaviour:** without `?topic` show the card and one shelf per topic; `kind` filters both; with `?topic` the list as today. Missing words and manager actions stay.

**Tests:** `ideas.test.tsx`.

### Task 4: Mock exams

**Files:** `practice/utils/collections.ts` (new), `mock-exam/mock-exams.tsx`, `api/attempts.ts` (mode filter), `messages`, page texts.

**Interfaces produced:** `collectionsOf(tests): { name, tests: { test, label }[] }[]`, newest book first, tests by number; `nextTest(collections, states): { test, label, collection } | undefined`.

**Behaviour:** running exam on top; search shows the grid as today; `?book=` shows one book; `?show=doing|new` filters rows; badges "Đã thi", "Đang thi"; abandoned does not count.

**Tests:** `collections.test.ts` (new), `mock-exam-pages.test.tsx`.

### Task 5: Listening

**Files:** `practice/components/library.tsx` (grid stays, `ClipCard` exported), new `library-shelves.tsx`, `api/library.ts`, `messages`, page texts.

**Behaviour:** no filter in the address shows the card and rows `topic=IDIOM`, `topic=GRAMMAR`, `source=IELTS`, `source=VSTEP` (8 each, empty rows hidden), tabs `?tab=short|ielts|vstep`. Card: first unfinished of `practised=true`, else the first idiom lesson.

**Tests:** `library.test.tsx`.

### Task 6: Speaking

**Files:** new `speaking/components/topic-picker.tsx`, `speaking/utils/topics.ts`, `components/home.tsx`, `setup/flow.tsx`, `api/speaking.ts`, `hooks/use-sessions.ts`, `messages`, page texts.

**Behaviour:** link `/speaking/new?test=&part=&mode=&step=examiner&from=speaking`; the flow starts with that part and mode, and Back from the examiner returns to `/speaking`. History, uses note, examiners link and the `open` gate stay.

**Tests:** `home.test.tsx`, `setup.test.tsx`, `topics.test.ts` (new).

### Task 7: check and hand over

- `bun run check-types`, `bun run lint`, targeted vitest files; push; read CI until green.
- Look at the four screens in a browser against a stand-in API, computer and phone width.
- PR to the fork, Kaneo to in-review, notify the owner.
