'use client';

/** Chapter 1, Walk backwards today: five rules that are only heard, and a man with a whistle. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../place/direct';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, tip } from './data/talk';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'Walk backwards today', vi: 'Hôm nay đi lùi' },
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
    Held,
    Hud,
    Clues,
    Ending: Result,
});
