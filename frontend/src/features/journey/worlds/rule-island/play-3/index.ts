'use client';

/** Chapter 3, The race for the key: a team, a coach in your ear, and Mr. Kien next to you. */
import { defineChapter } from '../../../street/chapter';
import { direct } from '../place/direct';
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
    place: 'play-3',
    title: { en: 'The race for the key', vi: 'Cuộc đua giành chìa khoá' },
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
