'use client';

/** Chapter 2, Three Suspects: after Nam through the rain, then two doors in a power cut, and a radio. */
import { defineChapter } from '../chapter';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Held } from './components/items';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, said } from './data/mission';
import { pages } from './data/night';
import { direct } from './direct';
import { sound } from './engine/noises';
import { createRun } from './engine/run';
import { fresh, load, save, store } from './logic/mission';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: 'Three Suspects', vi: 'Ba nghi phạm' },
    map,
    film,
    opening: [said.start],
    grammar: [...grammar, ...pages],
    store,
    start: (emit) => createRun(load(), emit),
    restart: () => save(fresh()),
    direct,
    sound,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: Result,
});
