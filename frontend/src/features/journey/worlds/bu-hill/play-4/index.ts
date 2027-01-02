'use client';

/** Chapter 4, The real Bu, the false Bu: three doors with a question, and a run after the last box. */
import { defineChapter } from '../../../street/chapter';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-4',
    title: { en: 'The real Bu, the false Bu', vi: 'Bu thật, Bu giả' },
    map,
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
