'use client';

/** Chapter 3, What Is the Street Hiding?: words in the rain, a rumour, and a shadow with a long tail. */
import { defineChapter } from '../chapter';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, said } from './data/mission';
import { direct } from './direct';
import { createRun } from './engine/run';
import { sound } from './engine/sound';
import { fresh, load, save, store } from './logic/mission';

export const chapter = defineChapter({
    place: 'play-3',
    title: { en: 'What Is the Street Hiding?', vi: 'Cả xóm giấu gì?' },
    map,
    film,
    opening: [said.start, said.first],
    grammar,
    store,
    start: (emit) => createRun(load(), emit),
    restart: () => save(fresh()),
    direct,
    sound,
    unvoiced: true,
    Scene,
    Hud,
    Clues,
    Ending: Result,
});
