'use client';

/** Chapter 1, The Missing Parcel: a phone without a signal, a photo of 8:05 and an order that is too heavy. */
import { defineChapter } from '../chapter';
import { Clues } from './components/clues';
import { Hud } from './components/hud';
import { Result } from './components/result';
import { Held, Scene } from './components/scene';
import { film } from './data/film';
import { map } from './data/map';
import { grammar, said } from './data/talk';
import { direct } from './direct';
import { createRun } from './engine/run';
import { sound } from './engine/sound';
import { fresh, store } from './logic/game';

const calm = () =>
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

export const chapter = defineChapter({
    place: 'play-1',
    title: { en: 'The Missing Parcel', vi: 'Gói hàng mất' },
    map,
    film,
    opening: [said.start],
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, calm()),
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
