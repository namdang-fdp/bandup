'use client';

/** Chapter 2, Hand in hand up the hill: people who do exactly what you say, and a cat who likes fish. */
import { defineChapter } from '../../../street/chapter';
import { sound } from '../place/sound';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Scene } from './components/scene';
import { map } from './data/map';
import { grammar, said, tip } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { fresh, store } from './logic/game';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: 'Hand in hand up the hill', vi: 'Chuyền tay lên dốc' },
    map,
    opening: [said.truck, said.line],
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
