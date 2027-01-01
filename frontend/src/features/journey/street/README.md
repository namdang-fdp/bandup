# The street: how to add a chapter

This is about Detective Town. For a chapter of another world read [its README](../worlds/README.md) first.

A chapter is one folder with its things, people, lines, rules and ending. You do not edit the street.
The smallest example is `tests/unit/features/journey/sample-chapter.tsx`: read it first. The big one
is `play-2` (Nam).

## Three steps

1. Make `play-<n>/index.ts`. **Its first line is `'use client'`**: the server reads the list of
   chapters. It exports `chapter = defineChapter({...})`, with `place: 'play-<n>'` or `'boss'`.
2. Add one entry to `chapters.ts`. Its key is the end of the address
   `/journey/detective-town/play/<key>`. The map opens its place by itself.
3. Run `npx vitest run tests/unit/features/journey`: it checks every chapter in the list.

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
| `sound`, `unvoiced: true`   | Your own noises; the device reads lines that have no file yet           |

## The street is the same for everybody

`data/street.ts` is one street on one evening. Your map is `onStreet({ add: [your pieces] })`. Give
`at` to start elsewhere, `without: ['prints', 'vendor', ...]` to leave things out (`Extra` has the
names), and `time: [8, 40]` for the clock in the shop. Any other list stands in place of the shared
one: `puddles: [...puddles, mine]`. Put `<Evening street={street} open={...} away={...} dark={...} />` into your
`Scene`: it draws the doors, the people, the prints and the light; `<Prints street={street} muddy
/>` draws only those. **All three doors are shut until you open them in both places**: `open` for
the eye, `solids: () => [shut.shop]` for the walls.

Your own piece is `own(at, { draw, boxes })` or `drawn(draw, at)`; a blocked way is `solid(...)`. What
you `add` never sinks; for a wall that could hide Bu, give a group. Another place is a whole
`StreetMap` of your own, as in `play-boss`. Do not move shared things: every chapter stands on them.

Where you stand (`spots.<name>`), as `x, z`. The street runs from x -5 to 62 and z -2.5 to 2.6.

| Street, west to east          |                               |                                 |
| ----------------------------- | ----------------------------- | ------------------------------- |
| `bu` 0, -1.5                  | `sageDoor` 4.5, -1.6          | `clayDoor` 9.4, -1.6            |
| `machine` (drinks) 11.9, -1.5 | `florist` 14.8, -1            | `flowersGate` (blue) 18.1, -1.9 |
| `shopGate` (blue) 24.2, -1.9  | `yard` 24.2, -3.7             | `shop` (Nam's) 24.2, -6         |
| `stall` (noodles) 28, -0.9    | `greenGate` 31.5, -1.9        | `roseDoor` 33.5, -1.9           |
| `hoa` (her door) 38.5, -1.7   | `shutter` 42.5, -1.9          | `grille` 46, -1.9               |
| `skyDoor` 49.7, -1.9          | `eastDoor` 58.95, -1.7        | `booth` (Mr. Tu's) 61.2, -0.8   |
| **Behind**: `lane` 32, -8.1   | `lights` (dead end) 29.3, -12 | `blueDeadEnd` 39.2, -12         |
| `laneEnd` (dead end) 51.5, -8 | `toPlaza` 48.2, -11           | `plaza` 49.5, -20               |
| `stairs` 48.2, -22.3          | `wayBack` 54.4, -12.5         |                                 |

Scooters stand at 37, -9.2 (blue) and 45.95, -9.2 (red), the bike at 36, 1.95. It is dry in `roofs`:
the shop, the stall and the booth. Ms. Hoa's umbrella and cat are not there: chapter 2 adds them.

**Saved game.** `createStore(fresh, 'play-3')`. New fields come from `fresh()`, another `v` forgets all.

## The run: rules without drawing

`start(emit)` gives a `Run`. `step(keys, dt)` is called for every picture, all else is only read.

- `createWalker(map, emit, { at, solids, targets, act })` moves Bu. Call `walk.step(keys, dt)`, move
  your people, then call `walk.look()`. Give it other keys, or only `walk.wait(dt)`, and Bu stands
  still while you use the keys yourself: `keys.x` and `keys.z` for a radio, `keys.hold` for E held.
  Keys that the street does not know, like Q, you listen to in `Hud`, while it is not `covered`.
- `targets` yields what E works on now. `act` gets the one that is near.
- `goal` (`{ en, vi }`), `busy` and `done` are read after every event and every 0.4 seconds. `busy`
  hides the keys over things and the hints. `done` marks the place on the map: true only at the real
  end. To end, `street.end()` stops the keys (`goOn()` gives them back); `game.end()` shows `Ending`.
- `emit({ type: 'mission' })` after everything that a reload must not undo: this saves.
- `emit({ type: 'say', lines, from })` speaks. A bubble hangs at `from`, or at the head that the
  speaker told with `street.setHead(who, head)` in every frame. **With neither, it does not show.**
- `shot` moves the camera: `talk` comes near, `still` looks from one point to another, `zoom`.
  `sky` changes the light (a power cut, a flash): keep each `mood` as one constant. `still: true`
  stops the rain in the air.
- `hidesMeaning(line)` keeps the Vietnamese away while the English is the puzzle. `nudge()` is what
  Bu thinks aloud after 22 seconds without anything new.
- Your own events go through the same `emit`, and `direct(game).hear` gets them.

## The game: what you ask of the street

`direct` and `Hud` get `game`: `say`, `tell` (a note at the bottom), `blink` (dark for a moment),
`paper`, `help(page)` (the notebook calls), `noise.play`, `noise.music`, `end()` (shows `Ending`).
After every sentence that was put together call `game.built(sentence(question, pieces), misses)`: the
lessons read it. The street calls `finishPlace` by itself.

## Ready to use

- Nam, Ms. Hoa, Mr. Tu: `<Suspect street who="hoa" at={() => run.hoa} mood={() => 'wary'} />`. `at`
  gives a `person(...)` that your run moves with `walkTo`, `stand`, `turnTo`, `lookAt`. Moods are the
  names of the portraits. The bubble finds them by itself. `material` makes a shadow of them. Mr. Tu
  sits in his booth at 61.2, -1.72. `play-2` has a Nam of its own, with bag and scooter.
  Anybody else: `Person` with a `look` of your own, or `buildBody` from the town.
- A sentence from pieces: `WordBar`, `judge`, `sentence`. `start` and `rest` make a gap, `also` holds
  more right answers, `end: '.'` is no question. Time: `limitOf`, `count`, and `run.timed` for the
  button in the menu. After `HELP_AFTER` wrong tries: `game.help(page)`.
- Somebody who may see you: `inSight`. Torch: `walk.lit(spot)`. A chase: `runAway`, `createForks`.
  Over a spot: `Pin`. A door: `Door`.

## Rules

- No Polly, and no edit of `data/voices.json`. Set `unvoiced: true` and list the new lines in the PR.
- A new speaker needs a name: one word in `Who` (`data/types.ts`) and one line in `NAMES`
  (`data/cast.ts`). The voice in `VOICES` is chosen by the coordinator. Without it nobody reads the
  line aloud, the device neither. These two files and `chapters.ts` are the only ones you share.
- Words on the screen: a group of your own in `messages/{en,vi}.json`, under `journey.street`.
- `logic/places.ts` changes only with the coordinator.
- `street.calm`: no shaking, no flashes. Free your geometry and textures in `street.onDispose(...)`.

## Play it with a script

In development `JSON.parse(document.querySelector('[data-street]').value)` tells, new every 50 ms,
where Bu is (`x`, `z`, `air`), what is `near`, `torch`, `clock`, `scene` (`intro`, `play`, `end`),
`heads` in pixels, and all that your `run.probe()` returns. It cannot change the game. Press real keys
(CDP `Input.dispatchKeyEvent`): hold D until `x` is right, then E when `near?.id` is right. To start
in the middle, write a saved game into `localStorage` first. Headless Chrome needs a GPU and a mouse:
`--use-angle=gl --blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2`.
