'use client';

/** Chapter 2, A clinic full of sheep: listen, say what is good for them, and lead a flock on tiptoe. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../place/direct';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: 'A clinic full of sheep', vi: 'Phòng khám đầy cừu' },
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
    Held,
    Hud,
    Clues,
    Ending: Result,
});
