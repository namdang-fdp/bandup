'use client';

/** Chapter 4, The tower with two of everything: both, either, neither, and four old tapes. */
import { defineChapter } from '../../../street/chapter';
import { direct } from './direct';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-4',
    title: {
        en: 'The tower with two of everything',
        vi: 'Tháp có hai thứ của mọi thứ',
    },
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
