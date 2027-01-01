'use client';

/** Chapter 4, Ten Past Eight: three papers, a tape that runs backwards, and a call in the rain. */
import { defineChapter } from '../chapter';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Held } from './components/items';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { grammar, said } from './data/case';
import { film } from './data/film';
import { map } from './data/map';
import { direct } from './direct';
import { createRun } from './engine/run';
import { sound } from './engine/sound';
import { load, restart, store } from './logic/case';

export const chapter = defineChapter({
    place: 'play-4',
    title: { en: 'Ten Past Eight', vi: 'Tám giờ mười' },
    map,
    film,
    opening: [said.start],
    grammar,
    store,
    start: (emit) => createRun(load(), emit),
    restart,
    direct,
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: Result,
});
