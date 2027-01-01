# The street: how to add a chapter

One 3D street, many chapters. The street walks, draws, rains, speaks and saves. A chapter is one
folder that brings its map, people, lines, rules and ending. To add one, you do not edit the street.

`play-2` (Nam) is the big example. The smallest one is
`tests/unit/features/journey/sample-chapter.tsx`: read it first, it is one page.

## Three steps

1. Make `play-<n>/index.ts`. **Its first line is `'use client'`**: the server reads the list of
   chapters. It exports `chapter = defineChapter({...})`, with `place: 'play-<n>'` or `'boss'`.
2. Add one entry to `chapters.ts`. Its key is the end of the address
   `/journey/detective-town/play/<key>`. The map opens its place by itself.
3. Run `npx vitest run tests/unit/features/journey`. `street-chapter.test.tsx` looks at every
   chapter in the list: its place, its pictures, and that nobody falls out of its map.

## What a chapter gives (`Chapter` in `chapter.ts`)

| Field                       | What it is                                                              |
| --------------------------- | ----------------------------------------------------------------------- |
| `title`, `grammar`, `Clues` | The notebook: right page is `grammar`, left page is `Clues`             |
| `film`, `opening`           | Pictures from `public/journey`, and what is said when a new game starts |
| `map`                       | The places, in metres. `x` goes east, `z` goes south, to the camera     |
| `store`, `start`, `restart` | The saved game, and the run made from it                                |
| `direct`                    | What is heard and written when something happens                        |
| `Scene`, `Held`             | People and things in 3D, and what Bu holds up                           |
| `Hud`, `Ending`             | Panels over the picture, and the last card                              |
| `sound`                     | Your own noises and tunes                                               |
| `unvoiced: true`            | The device reads lines that have no file yet                            |

**Map.** `groups` are lists of pieces from `data/parts.ts` and the town kit; your own piece is
`own(at, { draw, boxes })` or `drawn(draw, at)`. The group `always` stays. Any other sinks when it
stands before Bu. `place: toPlace(allPieces, START)` makes the walls. A `room` is seen from above
while its group `front` is down, so build its back and west walls high and the others into `front`.
The same street in another chapter: import `map` and `groups` from `play-2/data/map.ts`, do not copy:
`{ ...map, groups: all, place: toPlace(all.flatMap(({ list }) => list), START) }` with
`all = [...groups, yours]`.

**Saved game.** `createStore(fresh, 'play-3')` has a key of its own. Only chapter 2 has no name.
New fields get their value from `fresh()`. Another `v` forgets old games.

## The run: rules without drawing

`start(emit)` gives a `Run`. `step(keys, dt)` is called for every picture, all else is only read.

- `createWalker(map, emit, { at, solids, targets, act })` moves Bu. Call `walk.step(keys, dt)`, move
  your people, then call `walk.look()`. Give it other keys, or only `walk.wait(dt)`, and Bu stands
  still while you use the keys yourself: `keys.x` and `keys.z` for a radio, `keys.hold` for E held.
  Keys that the street does not know, like Q, you listen to in `Hud`, while it is not `covered`.
- `targets` yields what E works on now. `act` gets the one that is near.
- `goal`, `busy` and `done` are read again after every event and every 0.4 seconds. Goals are
  `{ en, vi }` in your data. `busy` hides the keys over things and the hints.
- `done` marks the place on the map, and a finished game opens with `Ending`. Make it true only at
  the real end of the chapter.
- To end: `street.end()` stops the keys, `game.end()` shows `Ending`. `done` alone does neither.
- `emit({ type: 'mission' })` after everything that a reload must not undo: this saves.
- `emit({ type: 'say', lines, from })` speaks. A bubble hangs at `from`, or at the head that the
  speaker told with `street.setHead(who, head)` in every frame. **With neither, it does not show.**
- `shot` moves the camera: `talk` comes near, `still` looks from one point to another, `zoom`.
- `sky` changes the light: a power cut, a flash, another time. Keep each `mood` as one constant.
  `still: true` stops the rain in the air.
- `hidesMeaning(line)` keeps the Vietnamese away while the English is the puzzle.
- `nudge()` is what Bu thinks aloud after 22 seconds without anything new.

Your own events go through the same `emit`; the street ignores them and `direct(game).hear` gets them.

## The game: what you ask of the street

`direct` and `Hud` get `game`: `say`, `tell` (a note at the bottom), `blink` (dark for a moment),
`paper`, `help(page)` (the notebook calls), `noise.play`, `noise.music`, `end()` (shows `Ending`).

- After every sentence that was put together: `game.built(sentence(question, pieces), misses)`. The
  lessons read it.
- The street calls `finishPlace` by itself. Do not call it.

## Kinds of play that are ready

| Want                       | Use                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A sentence from pieces     | `WordBar`, `judge`, `sentence`. `start` and `rest` make a gap, `also` holds more right answers, `end: '.'` is no question |
| A time limit               | `limitOf`, `count`, and `run.timed` for "no time limit" in the menu                                                       |
| Help after two wrong tries | `HELP_AFTER`, then `game.help(page)`                                                                                      |
| Somebody who may see you   | `inSight`                                                                                                                 |
| Torch                      | `walk.lit(spot)`                                                                                                          |
| A chase and its turnings   | `runAway`, `createForks`                                                                                                  |
| Walk, turn, look at you    | `walkTo`, `turnTo`, `lookAt`                                                                                              |
| A body                     | `Person`, with a `look` of your own, or `buildBody` from the town                                                         |
| Something over a spot      | `Pin`                                                                                                                     |
| A door                     | `Door`                                                                                                                    |

## Rules

- No Polly, and no edit of `data/voices.json`. Set `unvoiced: true` and list the new lines in the PR.
- A new speaker needs a name: one word in `Who` (`data/types.ts`) and one line in `NAMES`
  (`data/cast.ts`). The voice in `VOICES` is chosen by the coordinator. Without it nobody reads the
  line aloud, the device neither. These two files and `chapters.ts` are the only ones you share.
- Words on the screen: a group of your own in `messages/{en,vi}.json`, under `journey.street`.
- `logic/places.ts` changes only with the coordinator.
- Respect `street.calm` (reduced motion): no shaking, no flashes.
- Free geometry and textures you made with `street.onDispose(...)`.

## Play it with a script

In development, the page has `<output data-street hidden>`. It holds JSON, new every 50 ms: where
Bu is (`x`, `z`, `air`), what is `near`, `torch`, `clock`, `scene` (`intro`, `play`, `end`), `heads`
in pixels, and everything that your `run.probe()` returns. It cannot change the game.

```js
const now = () => JSON.parse(document.querySelector('[data-street]').value);
```

Press real keys (CDP `Input.dispatchKeyEvent`, or Playwright `keyboard.down`): hold D until
`now().x` is where you want to be, then press E when `now().near?.id` is right. Put what a script
must wait for into `probe`. Headless Chrome needs a GPU and a mouse, or the page asks for a
computer: `--use-angle=gl --blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2`.
To start in the middle, write a saved game into `localStorage` before the page loads.
