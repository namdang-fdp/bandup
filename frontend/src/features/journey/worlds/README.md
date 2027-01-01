# The worlds: how to build one

The planet B1 has eight worlds. Each has a map with nine places: a chapter you play, then the lesson
about what it made you use, four times, and the boss. A world is one folder here, `worlds/<id>/`, and
**several people build worlds at the same time: change nothing outside your folder**, apart from your
tests (`tests/unit/features/journey/<id>*`). If the shared code is in your way, say so in the PR.

`index.ts` is what the map knows: names, places, chapters and lessons. What is missing in `chapters`
or `lessons` is drawn locked, and a world without any is not found. The map, the addresses, the
titles and the saved places follow from it:

| Address                    | From                                |
| -------------------------- | ----------------------------------- |
| `/journey/<id>`            | the whole `World`                   |
| `/journey/<id>/play/<key>` | `chapters`: `1` to `4`, then `boss` |
| `/journey/<id>/lesson/<n>` | `lessons`: `1` to `4`               |

Detective Town is older: its chapters are in `../street/play-*`, its lessons in `../data/lessons.ts`.
It is the example for the quality we want. Play it before you start.

## A chapter

[The README of the street](../street/README.md) tells what a chapter gives and what the game gives
back. In another world these things differ:

- It is `worlds/<id>/play-<n>/index.ts`, and its entry goes in `chapters` of your `index.ts`:
  `1: { title, load: () => import('./play-1') }`.
- The place is your own: a whole `StreetMap`, as in `street/play-boss/data/map.ts`. Do not use
  `onStreet` or `Evening`, they are the town. A place for several chapters goes in `worlds/<id>/place/`.
- The saved game is `createStore(fresh, '<id>/play-1')`, with the name of the world in it.
- Words on the screen are `Text` in your folder, read with `text[locale]`. Do not touch `messages`.
- `unvoiced: true`, no Amazon Polly and no edit of `data/voices.json`. Give every spoken line in
  `spoken` of your `index.ts`, and the coordinator makes the voices. Give no line there that is only
  to be read, or that has a mistake in it.
- Pictures are `<id>/<name>` of `public/journey`. There are `film-1` to `film-4`, `boss` and the
  portraits. Make no pictures; write in the PR which one you miss.

## A lesson

`worlds/<id>/lesson-<n>.ts` exports `lesson`, built with `choice`, `gap`, `match` and `tiles` of
`../../data/lesson.ts`, and goes in `lessons`: `1: () => import('./lesson-1')`. Every exercise has a
`why` that is true for the right answer as well. In the scripts: _Chọn_ and _Nói_ are `choice`, _Điền_
is `gap` with chips, _Ghép_ is `tiles`, with `extra` for pieces too many and `also` for other right orders,
_Phân loại_ and _Nối_ are `match`, one for each row. _Nghe_ is a `choice` with
`hear: { who, en, vi }`: only the sound, written down after the right answer.

## People

`cast.ts` has their names and voices. Portraits are found by themselves: `portrait('kiki', 'sad')`.
An id belongs to one world only. Somebody who uses the voice of another says a line with the `who` of
that other person.

## Rules of the game

The owner played the town from start to end and asked for these. They count for every world, also where
the script in `docs/journey/b1` says something else.

1. **No writing tasks.** Choose, put together, listen, show, move. Nothing is typed.
2. **A reason after every answer**, after right ones too: short, in Vietnamese, about this sentence.
3. **Always clear why.** Before each task the player knows what Bu wants and why this helps. After it,
   Bu says what was found and where that leads. Nobody has to remember what was said long ago.
4. **A puzzle leads.** What to touch first is marked (`run.mark`), what reacts moves or lights up, and
   what looks accepted is accepted. A new kind of puzzle starts with an easy round.
5. **Everything has Vietnamese**: labels, signs, things you carry, hints. While the English is the
   puzzle, the meaning comes after the answer.
6. **Large and readable.** Panels fill the screen they need, text is 16 pixels or more, at 1280 by 720
   as well.
7. The menu (Esc) and the keys before the first game are there already. Add no "back to the map".
8. **Losing costs little**: back to the last moment, never to the start.
9. Say "Bu", never "AI". Promise nothing that is not there yet.
