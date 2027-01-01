'use client';

/** The boss, Mr. Noise: two rounds among his drums, a chase down the tower, and then silence. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../place/direct';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'Mr. Noise', vi: 'Ông Ồn' },
    map,
    film,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: Result,
});
