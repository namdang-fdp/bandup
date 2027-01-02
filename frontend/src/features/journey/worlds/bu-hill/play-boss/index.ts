'use client';

/** The boss, Kiki who knows everything by heart: a new question is stronger than a hundred answers. */
import { defineChapter } from '../../../street/chapter';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'The Parrot by Heart', vi: 'Vẹt Học Thuộc' },
    map,
    film,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit),
    restart: () => store.save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending: Result,
});
