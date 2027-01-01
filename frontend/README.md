# BandUp frontend

Next.js 16 app. The v1 IELTS screens were removed in BAND-38; use
`git show 4346872:frontend/<path>` to look at one while porting. New screens follow
[design/](../design/README.md).

## Run locally

Fill the root `.env` as in the [auth README](../auth/README.md), then from the
repo root:

```bash
(cd frontend && bun install)
docker compose build migrate backend
docker compose -f compose.yml -f compose.dev.yml up -d --no-build proxy frontend
```

Open http://localhost:3000, or your `PROXY_PORT`. The dev server runs in Compose
behind the proxy and reloads on save. Do not open the dev server directly: Spring
and auth reject writes from any other origin. Set
`COMPOSE_FILE=compose.yml:compose.dev.yml` in `.env` to drop the `-f` flags.

Open `/auth/login` or `/auth/register` on the proxy. Use Mailpit for local verification
and password reset. Signing in leads to `/home`. Account settings live under `/account` and `/account/security`.
The server checks `user:manage` before rendering the pages under `/admin` using
`SPRING_INTERNAL_URL` (default `http://backend:8080`). Set it only to a trusted
internal Spring origin. The sign-in, sign-up and security pages ask
`AUTH_INTERNAL_URL` (default `http://auth:3001`) which social providers have
credentials; there is no list in this app. The browser always uses the public proxy.

## Structure

Same layout as [RoleCue](https://github.com/cog-forge/rolecue/tree/main/frontend).
Create a folder when it gets its first file.

| Path                     | Content                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| `src/app/`               | Routes only. Pages compose feature components. Groups: `(public)`, `(auth)`, `(workspace)` |
| `src/features/<domain>/` | Product code: `api/`, `components/`, `hooks/`, `schemas/`, `utils/`                        |
| `src/components/ui/`     | shadcn primitives                                                                          |
| `src/components/`        | Shared UI that knows no feature                                                            |
| `src/components/exam/`   | What writing, reviewing and taking a test share: names of parts, audio, pictures           |
| `src/lib/exam/`          | How each exam is built: parts, question types, choices                                     |
| `src/lib/api/`           | The Axios clients for Spring and auth, `ApiError` and the generated types                  |
| `src/i18n/`, `messages/` | Locale cookie and the Vietnamese and English text                                          |
| `src/lib/billing/`       | What the plan of the learner still allows, for every feature that uses AI                  |
| `src/lib/auth/`          | Server helper that tells whether the browser holds a session cookie                        |
| `src/lib/stores/`        | Zustand stores shared across features                                                      |
| `src/lib/`               | Other infrastructure: hooks, sanitizing, helpers                                           |
| `src/providers/`         | App-wide React context, and the query client with its retry and 401 rules                  |
| `src/config/`            | Site constants and routes                                                                  |
| `tests/unit/`            | Vitest, mirrors `src/`                                                                     |

- Shared code never imports from `features/`. A feature does not import another
  feature's internals.
- TanStack Query owns server data, React Hook Form and Zod own forms, Zustand
  holds only client state. Do not copy server data into a store.
- Icons come from `lucide-react`; `components/ui/{book-text,clipboard-check,ear,eye,eye-off,hand-coins,history,layers,mail-check,shield-check,square-pen,user,users}.tsx`
  are the animated versions from [lucide-animated](https://lucide-animated.com). It has no `ear`; ours has the same interface.
- A page introduces its feature once with `<Workspace intro="…">`. The pictures are in
  `src/components/intro/scenes/`, their texts in the messages under `intro`. Never write "AI" there: it is Bu.
- Colours, fonts and shadows are tokens in `src/app/globals.css`, with the values of
  [design/system](../design/README.md). Use the shadcn components and those tokens
  instead of new CSS files.
- Motion: `enter` and `shake` in `globals.css`, `motion/react` where parts come and
  go, `MorphButton` for a button that reports progress. All respect reduced motion.
- An action that succeeds and leaves no other trace on screen confirms itself with a
  toast: a title and one line from Bu, in the `toast` messages of the feature and shown by its `hooks/use-toast.ts`.
  Errors of a form stay in the form.
- `app/not-found.tsx`, `error.tsx` and `global-error.tsx` cover every route. `StatusScreen` draws
  them, `ErrorScreen` adds the retry, which loads the data again before it draws the page.
- Pages with the sidebar live in the `(workspace)/(menu)` route group. Its layout keeps `WorkspaceShell`
  mounted between pages, which is what lets the sidebar animate.
- `features/identity/components/` has one file per screen. `form-fields.tsx` holds the
  fields they share, `hooks/use-auth-action.ts` runs every call to the auth service.

## The home page

`/` is a stair hill the visitor climbs by scrolling ([design](../docs/superpowers/specs/2026-12-23-band-46-landing-page-design.md)).
The words are ordinary HTML in `src/features/marketing/`; the hill is in
`src/features/town/hill/`.

- Browsers with a GPU get the live hill, small screens only when held upright.
  Everyone else gets pictures of it from `public/landing/`. After changing the hill, take them again
  with `bun scripts/hill-stills` (needs Chrome) and commit them.
- The page makes no promises. The bar at the top announces only something that already
  works: when it ships, change `newest` in `components/news.tsx` and the `landing.news`
  messages. Set `newest` to `null` to hide the bar.
- The exam facts are in `components/exam.tsx` and the `landing.exam` messages. Check
  them against the ULIS format before changing them.

## The alley

`/alley` is a 3D place drawn with React Three Fiber ([engine](../docs/superpowers/specs/2026-12-22-band-41-town-engine-design.md),
[kit and map](../docs/superpowers/specs/2026-12-23-band-42-town-kit-design.md),
[details](../docs/superpowers/specs/2026-12-23-band-43-alley-details-design.md),
[café](../docs/superpowers/specs/2026-12-23-band-44-may-cafe-design.md),
[Maggie, the cat and sound](../docs/superpowers/specs/2026-12-24-band-45-town-life-design.md),
[Tom and town talk](../docs/superpowers/specs/2026-12-24-band-70-town-talk-design.md)).
Nothing links to it yet and search engines are told to stay away. To look at it
without the rest of the stack, run `bun run dev` here and open
http://localhost:3000/alley.

| Path in `src/features/town/` | Content                                                                     |
| ---------------------------- | --------------------------------------------------------------------------- |
| `engine/`                    | Rules and drawing without React: ink, shapes, sky, walking, controls, sound |
| `kit/`                       | Whole pieces, such as a house or a bench: shape, what is solid, seats       |
| `maps/`                      | One file per place: a list of pieces and where they stand                   |
| `hill/`                      | The home page's hill in plain Three.js: path, shapes, camera                |
| `components/`                | Thin: they call the engine once a frame                                     |

- Only `components/scene.tsx`, `components/hill-scene.tsx` and what they import may
  import `three`, so other pages stay light and the home page is readable before the
  3D arrives. The smoke test checks that no page's HTML asks for it.
- Whatever makes sound, listens or holds GPU memory belongs to `createTown()`, and
  its `dispose()` must let go of it.
- A new piece is a function in `kit/` that returns a `Part`, plus its name in
  `kit/index.ts`. Its front faces +z; use `world.random`, never `Math.random`. A
  line in the map places it, and walls, seats and prompts follow from that.
- `kit/draw.ts` draws what the alley shares with the home page's hill: houses, shops,
  plants. Changing it changes the home page too, and then its pictures.
- What sticks out of a wall must leave room for walkers and the camera behind them: an
  awning just under 2 m may reach 1.1 m, from 2 to 3 m nothing reaches past 0.25 m, above 3 m
  anything goes. What is in a walker's way belongs in the piece's `boxes` or `circles`.
  The test covers body height and 2.1 to 3 m, not the awnings between them.
- The café in `maps/cafe.ts` is a second place behind the café's front, in the same
  coordinates, so its window shows the real alley: change the yard or the houses across
  from it and the view from the café changes too. `components/places.tsx` draws both and
  hides what you cannot see from where you are.
- In a room the camera may step 1.5 m outside, and the walls in between go away with
  whatever hangs on them. A piece says which wall it is on with `side`. Deep things go
  on the back wall only; on the other three nothing reaches past 0.3 m, or walking along
  them would make them vanish.
- Rules for whoever lives there are in `engine/neighbours.ts`, and `components/neighbours.tsx`
  draws them. Their places are pieces of the map: Maggie's comes with the bookshop, `nap` is
  where the cat sleeps at one time of day. It must lie on something that is already solid.
- Tom comes to the café ten seconds after you step behind the counter. Three files that know no
  React and no Three.js run his visit: `engine/story.ts` takes events and answers with the next
  state, `engine/script.ts` has his lines and your three answers for each state, and
  `engine/visit.ts` has the clock, his way through the room and your steps at the machine. Whoever
  gives him other words replaces the script and leaves the story alone. A visit is settled by its
  seed, so a test can play the same one again.
- A place has guests when its map has a `bar`: where they come in, order, wait and pick up. While
  Tom is there and you stand behind the counter, and whenever there is an answer to pick, the
  number keys belong to that and not to the sky.
- Every sound is synthesised in `engine/noises.ts`; `engine/sound.ts` says when each is
  heard. A piece that makes a sound says so with a `sound` use, so the sound moves with
  it. One on the street goes through `outdoors`, or walls would not muffle it.
- `town.calm` is true when the system asks for less motion. It is read once, when the page
  opens. Anything new that moves by itself must stand still then.
- `engine/quality.ts` draws fewer pixels when two seconds go by under 50 fps, and tries more
  again after 20 smooth ones. If you set the resolution anywhere else, the canvas sets
  it back whenever the page renders.
- The alley stays under 150,000 triangles, Maggie and the cat included, and fewer than
  200 are left: the next neighbour needs simpler houses first. The map alone has about 145,100
  and its test stops at 145,200. The café stays under 40,000, guest
  included. It has about 20,300, and Tom with his glass and yours adds 3,000 of his 6,000.
- `alley.test.ts` walks the real map: no way out, every seat in reach, the camera
  free, nothing in its way, no gap to squeeze through, shadows as far as you can see,
  not too many triangles. `cafe.test.ts` does the same for the café, and checks that no
  wall hides you at any seat or post. Run both after moving anything.
- `tests/town-probe.js` measures frame time and what is left behind after leaving,
  and walks. Load it before the page (a DevTools init script) and call
  `townProbe.frames()`, `townProbe.left()`, `townProbe.go(seconds, ...codes)` or
  `townProbe.turn(degrees)`. `townProbe.slow(8)` draws everything eight times, to pretend the
  graphics card is weak. Measure the production build, on an idle computer.
- `live/` walks the alley with others: `stroll.ts` enters, leaves and tells where you are,
  `crowd.ts` keeps where the others are and is read every frame, 250 ms late. Neither renders
  the page. Only who is there does.
- Everybody else is drawn by `components/others.tsx` with at most 1,800 triangles; the test counts
  the whole alley with eleven of them, which stays under 172,000. Below 30 fps only the nearest
  six are drawn.
- `live/voice.ts` is a call like those of study rooms, in its own `CallSession`: it asks for the
  five nearest within 10 m and lets go at 13 m. The server refuses from 15 m on, whatever is asked.
- `live/sayings.ts` keeps what people just said or showed, for the bubbles over their heads. The
  chat itself is the one of a study room, read again on the topic of the alley.
- Without a mouse or WebGL 2 there is `components/bench.tsx`: the same alley as a page, without
  `three`. The server finds its learner a place by the well (`AlleyWalkPolicy.WELL`), so walkers can
  come and talk to them. Move the well or its bench and that list has to move too.
- `components/board.tsx` names who is called into the speaking room, over the well and on the bench.
  It reads the same people as the signs. The queue itself, its bar and its chime belong to
  `features/speaking/queue`.
- `tests/town-crowd.js` fills the alley with people who walk about, without a server. Load it
  before the page like the probe, with the cookie `bandup.session_token=any`, and open
  `/alley?crowd=11`.

## The worlds of the roadmap

Every world of the story game is a folder in `src/features/journey/worlds`, with its map at
`/journey/<id>`. [Their README](src/features/journey/worlds/README.md) tells how to build one.

`/journey/detective-town` is map 5 of the learning roadmap
([design](../docs/superpowers/specs/2026-12-31-band-148-detective-map-design.md),
[script](../docs/superpowers/specs/2026-12-31-band-148-detective-map-levels.md)). It needs no
backend: progress stays in the browser. A developer build opens it for anybody; elsewhere
only an admin gets in.

The island has nine places: four chapters, the four lessons at `lesson/1` to `lesson/4`, and the
boss. `logic/places.ts` remembers what is done. A new chapter is one line in
`street/chapters.ts`; a place without a page is drawn locked and holds nobody up. The lessons are data
in `data/lessons.ts`. The fourteen levels of `data/levels.ts` are no longer opened from the map.

The story and questions are data in `src/features/journey/data`, one Three.js canvas draws the
places and the text and buttons are HTML above it. The chapters are at `/play/<n>`, and
[their README](src/features/journey/street/README.md) tells how to add one. These scripts make what is
not written by hand:

- `scripts/journey-art.py <folder>` cuts and shrinks the drawings of the town into `public/journey`,
  and `scripts/journey-worlds-art.py <folder>` those of the other worlds.
- `scripts/journey-voices.ts` then `journey-voices.py` make the Amazon Polly voices of changed
  sentences. Run them after changing a spoken line; a line without a file uses the voice of the device.
- `scripts/journey-asr.sh` downloads the TinyASR model (35 MB, not in Git) into `public/asr`.
  Without it the player chooses the sentence instead.

## The privacy policy

`/privacy` is the `privacy` messages, drawn by `features/legal/`
([design](../docs/superpowers/specs/2026-12-24-band-51-privacy-page-design.md)). It says only what
runs today. A change to what is collected, who receives it or how long it is kept updates both
languages and the date in the same pull request.

## Plans and payments

`features/billing/` has My plan (`/account/plan`) and the page payOS sends a buyer back to
(`/account/plan/orders/[id]`); `/purchase-policy` is the `purchasePolicy` messages
([design](../docs/superpowers/specs/2026-12-25-band-62-plans-billing-design.md)).

- Every monthly plan is sold to everyone. `/purchase-policy` is public and linked from the landing page.
- Dates and money come from `GET /billing/orders/preview`. The screens work none of them out.
- The order page never reads its address: it asks Spring to ask payOS once, then reads the order.
- A feature is shown only when `lib/billing/features.ts` names it and `billing.features` has its words.
- `/admin/orders` finds orders and records refunds: it sends no money. `/admin/users` shows each plan
  and grants or takes one. Both need `billing:manage`.
- `components/plan-meters.tsx` draws the uses left, on the plan page and in the account menu. The ring on
  the account button shows the feature with the smallest share left.

payOS has no test mode: with real `PAYOS_*` keys an order moves real money. payOS cannot call a
developer machine, so there an order is settled when its page opens, or by the job that asks payOS every
minute.

## Writing and reviewing tests

`features/content/` has the author's pages (`/my/tests`) and the reviewers' (`/admin/tests`).

- The rules of an exam live in Spring (`ExamPolicy`). The editor shows the `problems` that every
  save answers with and does not check them itself. `lib/exam/exam-structure.ts` only knows what a
  new test looks like; `backend/src/test/resources/exam-skeletons.json` is tested on both sides.
- `hooks/use-autosave.ts` saves 2 seconds after the last change, one request at a time. Each save
  sends the `editVersion` it started from. `TEST_CHANGED` stops it until the author picks a version.
- A save gives every file a new id. `utils/test-form.ts` puts the new ids in the form without
  touching the texts, so the caret stays where it is.
- `utils/ai-prompt.ts` writes a prompt for one part, which authors give to an AI of their own together
  with photos of a book. The answer is pasted when a test is imported, or into an open part. BandUp calls
  no AI for this. A new kind of question needs a rule there; the test reads every prompt's shape back.
- `utils/read-answer.ts` finds the JSON in an answer by counting brackets, not by its code fence, and
  tells one that was cut from one that is damaged. It then goes through `importSchema` like a file.
- A pasted part keeps the files that were attached (`keepMedia`). When its question numbers jump they are
  left alone, because the AI has probably skipped a question and the next save says where.
- `COVER` is a third kind of file, at most one for each part, set in a card of its own that shows the drawing until then. It
  shows in lists only: the paper of a learner never has it, while authors and reviewers see it labelled.
- The review page reads the history before the test and never reads again by itself, so nobody
  publishes a version they did not see.
- `utils/test-diff.ts` compares a submission with the one before, or a new version with its original.
  Ids change with every save, so it matches by text and position and never by id. Another answer must
  always show: questions without words of their own (gaps) are matched by position alone, and an answer
  is compared together with the words of its option. `components/test-changes.tsx` shows the result as
  plain text.
- `/admin/tests/flags` lists what learners reported. A note is plain text, never Markdown. Nothing in the
  answers says who sent it, and an author gets neither the note nor a count (`components/my-flags.tsx`).
  `/admin/tests/[id]?question=…` opens the test at a question.

`/admin/lessons` has the short lessons of the listening library, for `content:review`. Publishing and
taking down need `content:publish`.

- A file goes straight to storage when it is chosen (`hooks/use-upload.ts`), and cannot change later.
- `useLesson` reads again every 3 seconds while a machine writes the transcript, and never otherwise:
  every read gives new links, and a new link stops what is playing.
- `utils/long-sentences.ts` warns about sentences too long to be handed in (over 300 words).
- [`tools/voa-lessons`](../tools/voa-lessons/README.md) adds the first forty lessons as drafts.

## Packages

Scripts and agents send content with a token, see [tools/intake](../tools/intake/README.md). The site
has the pages around that, in `features/intake/`; the tokens themselves are in `features/identity/`.

- `/account/tokens` makes and revokes tokens. A token is on screen once and is never stored here.
- `/my/packages` shows senders what became of each item.
- `/admin/intake` is for `content:review`. Publishing unlocks when the samples were opened. The server
  picks them and counts them, so the page only says how many are left.
- `/admin/tests/[id]?package=…&item=…` is the page of one test with the package on top, and so are
  `/admin/decks`, `/admin/ideas`, `/admin/lessons` and `/admin/blog`. The routes join the features
  (`package-reading.tsx`); neither imports the other. A page calls `useReading(version)` from
  `components/reading.tsx` when it shows a version that waits: without that call its samples never
  count as read. A new type needs a line in `features/intake/reading.ts` and such a page.
- `/account/tokens/connect` tells people how to connect an AI over MCP. It says "tried" only for what
  somebody really connected.
- Keys: `J` goes on, `P` publishes after a question, `R` returns. `useKeys` leaves them alone while
  somebody types or a dialog is open.
- Publishing, returning, taking down and solving run in the background. The page looks again every
  2.5 s until the action has ended, then lists what was left behind and why.

## The blog

`features/blog/` has the public pages (`/blog`, `/blog/[slug]`), the author's (`/my/posts`, `/my/saved-posts`),
the reviewers' (`/admin/blog`) and the comments below articles and tests
([design](../docs/superpowers/specs/2026-12-26-band-29-blog-design.md)).

- `api/server.ts` reads articles **without cookies**, so the HTML is the same for everyone and works
  without JavaScript. What belongs to one reader (reactions, saved, comments) loads in the browser.
- `OpenShell` puts public pages in the sidebar for people with an account and under a plain header for
  visitors. Below it `useOpenAccount()` is the account, `null` for a visitor, `undefined` until it is known.
- An article is a tree of nodes, never HTML. `components/rich-text.tsx` draws the nodes it knows and
  leaves out the rest. Spring refuses the same things in `RichTextPolicy`, so change both together.
- Only `components/rich-editor.tsx` imports Tiptap, and only the editor page loads it. The smoke test
  fails when a reading page does. `components/comments.tsx` loads the thread when the reader comes near it.
- `hooks/use-post-autosave.ts` saves like the test editor. `POST_CHANGED` stops it until the author picks
  a version.
- `utils/picture.ts` turns a photo into an upright JPEG of at most 2 MB, the only kind Spring takes.
- The page of an article is laid out by its own width (`@container`), because the sidebar changes it.
- `components/contents.tsx` draws the line beside the headings (`utils/rail.ts`) and moves its bright part
  to what `hooks/use-reading.ts` finds on the screen. The idea is the "clerk" contents of Fumadocs.
- Whoever has to sign in first comes back: call `useSignInFirst()`, which remembers the page
  (`lib/auth/return-to.ts`).
- `components/blog-shelf.tsx` is the part of the home page with the newest articles. It shows nothing when
  there are none or Spring does not answer.
- `components/view-counter.tsx` reports a view after the page was visible for ten seconds.
- An old address answers with the article and its current `slug`. The page redirects with 308.

## Notifications

The bell is `features/engagement/components/notification-bell.tsx`. The `(menu)` layout hands it to `WorkspaceShell`,
so `identity` knows nothing about it. The layout of `/blog` does the same through `OpenShell`, for signed-in readers
only. The study room of a learner goes on there the same way (`features/room/components/room-elsewhere.tsx`). The shell asks for the number of unread ones every minute (`lib/notifications/use-unread.ts`); on a phone the
menu button shows a dot. It opens a popover that is never higher than 32rem. A new type needs an icon, a text and a place to open in that one component.

## Taking a test

`features/practice/` has the list of tests (`/practice`), a test and its parts (`/practice/[testId]`),
the attempt (`/attempts/[id]`), its result and review, and the history (`/attempts`). The attempt and
the review have no sidebar, so they live outside `(menu)`.

- `hooks/use-answers.ts` keeps every answer. A change goes to `localStorage` first and to Spring a
  second later, and leaves the browser once Spring has it. What the page shows is the server's copy
  with the unsent answers on top. Tabs take turns to send (Web Locks); the last answer to a question wins.
- `utils/pending-answers.ts` is the only place that touches those keys. They hold the user id: whoever
  signs in next on the same computer neither sees nor sends them.
- The clock counts to `deadlineAt` with the server's time, from the `Date` header. At zero the page locks,
  sends what is left and submits. Spring takes answers for 30 more seconds; after that the page
  says which ones do not count and waits for the learner.
- The attempt page must never call `GET /attempts/{id}/result`. Correct answers, explanations and
  transcripts reach the browser only after submitting.
- `components/report-dialog.tsx` reports a mistake in the test. It says "report", because a flag here is a
  question marked for later. A wrong answer is only offered after submitting, and Spring refuses it before.
  The dialog stays outside of `<main>`, whose handlers log what the learner does.
- Links to recordings and pictures expire after an hour. `components/exam/use-renewed-media.ts` asks for
  the paper again and the player goes on from the same second.
- A scaled score is always shown as an estimate, and only when a whole skill was taken.
- AI grades a letter or an essay when the learner asks for it, from the result or the review
  ([design](../docs/superpowers/specs/2026-12-24-band-80-writing-grading-screens-design.md)). What
  can be done with an essay comes from Spring alone: `utils/gradings.ts` reads it from the result.
  While one is being graded, `useResult` asks for the result again, less often the longer it takes.
  With AI off (`GRADING_UNAVAILABLE`) nothing about grading is shown.
- A writing score is a grade, not a number of questions. Never add it to the right answers.
- What AI says and what the learner wrote are shown as plain text, never as Markdown.
- Tests to try it with are in [docs/samples/band-52](../docs/samples/band-52/README.md).
- `/placement` tells learners where they start: a short test per skill (`placement.tsx` here) or scores of an
  earlier exam (`features/analytics/components/old-scores.tsx`). The short test is an attempt with mode
  `PLACEMENT`: no clock, once per paper, and submitting leads back to `/placement`. Whoever has
  `content:publish` picks the papers at the bottom of that page.

## Mock exam

`/mock-exams` lists the tests with all four skills, `/mock-exams/tests/[testId]` is the lobby, `/mock-exams/[id]`
the exam itself, `/mock-exams/[id]/room` its speaking room and `/mock-exams/[id]/result` the result
([design](../docs/superpowers/specs/2026-12-27-band-53-mock-exam-design.md)). The code is in
`features/practice/components/mock-exam/`. An exam is an attempt with mode `MOCK_EXAM`, so it is in the history,
and `utils/attempt-links.ts` knows which page an attempt opens.

- Spring says which stage the exam is in and until when. The page only shows it. `keepExam` in `hooks/use-mock-exam.ts`
  keeps the newest state by `serverNow`, so that a late answer never opens a closed part again.
- Answers go through the same `use-answers.ts` as in practice. At zero the page locks and sends what is left
  together with the order to hand in the part, which Spring takes for five more seconds.
- `recordings.tsx` plays the recordings in order. There is nothing to press but the volume. After a reload it goes
  on where the clock of the server is. A browser that wants a click first gets a button.
- The paper of an exam has no links to recordings. Each one comes from its own route, which notes the start.
- Never ask for `/attempts/{id}/result`, `/paper` or `/submit` during an exam. Spring refuses them.
- While the exam is open `<html>` has `data-still`: no animation and no transition, only the clock moves.
- `practice` does not import `speaking`. The pages in `src/app` put the microphone check and the room in.
- There is an overall score only when all four skills have one. Everything converted is marked as an estimate.

## Listening

`features/practice/` also has the library of clips (`/listening`: short lessons and the listening parts
of tests, `components/library.tsx`) and a clip, sentence by sentence (`/listening/[clipId]`, without the
sidebar; [design](../docs/superpowers/specs/2026-12-25-band-85-dictation-shadowing-design.md)).
`/dictation` was the old list and sends its visitors on, filters included.

- A clip of the library opens a dialog to choose between dictation and shadowing (`?mode=shadowing`).
  The clip itself has no switch: each screen has one task.
- A listening part of a test shows its uploaded cover, if any, like the poster of a lesson.
- The filter shows only topics that have lessons (`filledTopics` in `library.tsx`). Add a topic there
  together with its first lesson.
- The library hears of a lesson or a test within five minutes of publishing, when Spring compares
  practice with content.
- `components/exam/use-sentence-player.ts` plays one sentence of a video or audio file and stops at its
  end. `MediaScreen` draws the recording, `SentenceControls` the buttons. It knows nothing of dictation:
  the page says which sentence is open and whether to cover the words printed in the picture. The
  picture has no controls of the browser, because full screen would show what is covered.
- A clip without times (`timed = false`) uses `AudioPlayer`, which plays the whole file.
- The text of a sentence is asked for when it is opened, never earlier. After that the browser has it,
  so colours show while typing, but the score always comes from Spring.
- `utils/words.ts` compares and splits words the way Spring does (`TextPolicy.java`). Change both
  together; its test has the examples of the tests in Java.
- `word-boxes.tsx` goes to the next box because of what is in a box, not because of a key: input methods
  and phones do not say which key was pressed. Nothing moves while a word is being composed.
- `useClip` asks for a clip once per visit. Every call gives new links, and a new link stops what is
  playing. Sentences saved since then stay in the page and win over a clip asked for again.
- What is typed is not kept in the browser: it survives a lost connection, not a reload.
- `?mode=shadowing` repeats sentences aloud instead (`components/shadowing.tsx`). `use-recorder.ts`
  records with `public/recorder-worklet.js` and stops when it gets quiet; `utils/recording.ts` makes the
  WAV that `RecordingPolicy.java` accepts. Recordings stay in the page. One is sent only to be scored,
  never while scoring is off, used up, or when no voice was picked up.
- `utils/speech.ts` turns what Azure reports into one mark for each word, writes its sounds like the
  dictionary, and picks the advice for the one sound to work on.

## Studying words

`features/vocabulary/` has the decks (`/decks`), a deck and its cards (`/decks/[id]`), adding many cards
at once (`/decks/[id]/add`) and the ways to study: `flip`, `choice`, `type`, `cloze`, `match` and
`test` ([design](../docs/superpowers/specs/2026-12-24-band-64-vocabulary-screens-design.md),
[games](../docs/superpowers/specs/2026-12-26-covers-and-word-games-design.md)). Studying has no sidebar, so
those live outside `(menu)`.

- `hooks/use-answer-queue.ts` keeps every answer in `localStorage` until Spring has it, and sends them
  every ten seconds, at the end of a round and when the page is left. Every page about decks uses it
  once, so opening any of them also sends what an earlier visit left behind.
- Each answer gets its `answerId` in the browser. Sending it again is safe: Spring counts it once.
  Never make a new id for a resend.
- `utils/answer-store.ts` is the only place that touches those keys. They hold the user id and the
  answer id, so nobody sends the answers of someone else and two tabs never write over each other.
- Progress on screen is the server's copy with the waiting answers on top (`utils/progress.ts`).
- Choices need three other cards that differ in both word and meaning (`utils/choices.ts`). A card
  without them is left out, and a deck without any such card has `choice` and `test` closed.
- `utils/cloze.ts` finds the word of a card in its example, also when it is inflected. A card without a
  match is not asked. An irregular verb it does not know goes into its table.
- `match` is a game against the clock and sends no answers: a pair may be right by elimination. It only
  keeps the best time of the owner on the deck.
- Every deck has a picture: an uploaded one (`components/deck-picture.tsx`, only for `content:publish`; a
  copy keeps it) or the drawn stack of cards.
- `hooks/use-voice.ts` reads words with a voice of the browser. A question never offers to read its answer.
- `utils/text.ts` cleans text the way Spring does (`VocabItemRequest`). Change both together.

## Turning ideas into sentences

`/ideas` is part of `features/vocabulary/`: questions to answer in English, with Vietnamese where a word
is missing ([design](../docs/superpowers/specs/2026-12-25-band-82-missing-words-design.md)).

- `/ideas/questions/[id]` is where an answer is written, `/ideas/[id]` is one submitted answer. Nothing
  before submitting may hint at words, so earlier missing words are not shown on the writing page.
- What is written stays in `localStorage`, under the user and the question, until Spring has it
  (`draftOf` in `utils/ideas.ts`).
- What the AI returns is shown as plain text. Never pass it to `Markdown` or `SafeHtml`.

## Home

`/home` puts cards of several features together, like `/account`: features do not import each other,
the page does. Each card reads its own data and leaves its place empty when it has nothing to say,
so one that fails does not take the others with it.

## Study habit

`features/engagement/` has `/account/habit`: today and the streak, the goal of each day and the mail
reminder ([design](../docs/superpowers/specs/2026-12-25-band-27-habit-design.md)).

- `components/today-card.tsx` reads its own data, so any page can show it.
- Spring works out the streak, the day and the week. The browser never counts days itself.
- `/reminders/off#<token>` is the link in the mail and works without a session. The page sends the
  token by itself; loading the link alone, as mail scanners do, changes nothing.
- `/achievements` has XP, personal bests and badges
  ([design](../docs/superpowers/specs/2026-12-25-band-93-xp-badges-design.md)). What studying is worth
  and the list of badges come from Spring; a new kind of badge also needs an icon and two texts.
- `/league` has the weekly league and the friends board
  ([design](../docs/superpowers/specs/2026-12-25-band-96-weekly-league-design.md)). Spring decides who
  is shown, the ranks and who moves. Never rank or filter in the browser.

## Calling the API

- `src/lib/api/schema.d.ts` is generated. After `backend/openapi.json` changes, run
  `bun run api:types`. CI fails when the two disagree.
- Files go straight to storage with plain `axios`, never `apiClient`: it is another site and must
  not get our headers. See `features/content/hooks/use-upload.ts`.
- Every call lives in `features/<domain>/api/`, one function per endpoint:
  `client.method<Response>(path, body).then(unwrap)`. Queries are wrapped in
  `hooks/`; components call no client. Calls made by the Next.js server are in `api/server.ts`.
- `apiClient` is for Spring, with types from `schema.d.ts`. `authClient` is for the auth service,
  which has no OpenAPI file, so its few types are written by hand in `api/auth.ts`.
- Every failure of either client is an `ApiError` with a `code`. Show it with `useErrorMessage()`.
- A 401 sets the session query to `null` and drops loaded data. Reads are retried
  only when the server is unreachable, writes never.

## Languages

- All text goes in `messages/vi.json` and `messages/en.json` with the same keys.
  Each Spring error code needs an `errors.<CODE>` text.
- The browser gets only the texts that `<Texts names={…}>` (`src/i18n/texts.tsx`) names, for the
  client components inside it. The root layout gives those of every page, a layout those of its
  group, a page the rest; each adds to the ones around it. Lists that routes share are in
  `src/i18n/text-groups.ts`. `room` is everything below it, `room.*` only the texts directly under it.
  Server components need no names.
- `tests/unit/i18n/routes.test.ts` follows the imports of every route. It fails with the name and the
  file when a client component uses a text its route does not give, and when a route gives one that
  nothing uses. It cannot see a key that only running the code tells: it then wants the whole group.
- The server reads only the `NEXT_LOCALE` cookie. `LocaleSync` makes the cookie
  follow the profile of a signed-in user.
- Call `router.refresh()` after sign-in and sign-out. Sign-out must also call
  `writeLocaleCookie(null)`, so a shared computer forgets the choice.

## Checks

| Command                               | What it checks                                     |
| ------------------------------------- | -------------------------------------------------- |
| `bun run lint`                        | ESLint                                             |
| `bun run check-types`                 | TypeScript                                         |
| `bun run test`                        | Unit tests (Vitest)                                |
| `bun run build && bun run test:smoke` | Requests every page of the built standalone server |

Set `SMOKE_URL` to run the smoke test against a server that is already running,
such as a container.

## Rules for this code

- Text of a test is Markdown by any user. Show it only through `src/components/markdown.tsx`:
  HTML stays text, links open in a new tab, pictures from other sites do not load.
- Render user or exam HTML only through `src/components/safe-html.tsx`. The one other place with
  `dangerouslySetInnerHTML` is `features/blog/components/json-ld.tsx`, for structured data. Lint rejects
  it everywhere else.
- Admin routes need a role check on the server and in the API, not only a hidden
  menu ([ADR-011](../docs/adr/011-web.md)).
