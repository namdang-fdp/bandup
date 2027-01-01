'use client';

/** The boss, Cáo Bẫy: a theatre full of traps, three cards, and the reason for everything. */
import { defineChapter } from '../chapter';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { Held } from './components/stage';
import { film } from './data/film';
import { grammar, said } from './data/talk';
import { map } from './data/theatre';
import { direct } from './direct';
import { createRun } from './engine/run';
import { sound } from './engine/sound';
import { load, restart, store } from './logic/boss';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'The Trickster Fox', vi: 'Cáo Bẫy' },
    map,
    film,
    opening: [said.bell],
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
