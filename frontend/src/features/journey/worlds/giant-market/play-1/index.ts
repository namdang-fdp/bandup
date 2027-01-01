'use client';

/** Chapter 1, The rising dough: how much, how many, and a wand that does exactly what you say. */
import { defineChapter } from '../../../street/chapter';
import { soundWith } from '../kit/sound';
import { Wand } from '../place/magic';
import { direct } from './direct';
import { film } from './film';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun, fresh, store } from './run';
import { Scene } from './scene';
import { grammar, said, tip } from './talk';

const calm = () =>
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'The rising dough', vi: 'Khối bột phồng' },
    map,
    film,
    opening: [said.apple],
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, calm()),
    restart: () => store.save(fresh()),
    direct,
    sound: soundWith(),
    unvoiced: true,
    Scene,
    Held: Wand,
    Hud,
    Clues,
    Ending,
});
