'use client';

/** Chapter 2, The tower of goods: a, an, the, or nothing at all. */
import { defineChapter } from '../../../street/chapter';
import { isCalm } from '../kit/calm';
import { soundWith } from '../kit/sound';
import { Wand } from '../place/magic';
import { direct } from './direct';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun, fresh, store } from './run';
import { Scene } from './scene';
import { grammar, tip } from './talk';

export const chapter = defineChapter({
    place: 'play-2',
    title: { en: 'The tower of goods', vi: 'Tháp hàng' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, isCalm()),
    restart: () => store.save(fresh()),
    direct,
    sound: soundWith(({ tone, hiss }) => ({
        noises: {
            creaks: () =>
                tone(170 + Math.random() * 70, 120, 0, 0.14, 0.09, 'sawtooth'),
            rattle: () => {
                for (let i = 0; i < 6; i++)
                    tone(260 - i * 18, 150, i * 0.07, 0.07, 0.2, 'triangle');
            },
            crash: () => {
                for (let i = 0; i < 9; i++)
                    tone(300 - i * 20, 70, i * 0.09, 0.12, 0.28, 'triangle');
                hiss('lowpass', 1600, 200, 1.5, 0.5);
            },
            meow: () => {
                tone(520, 880, 0, 0.18, 0.1, 'sawtooth');
                tone(880, 430, 0.18, 0.4, 0.1, 'sawtooth');
            },
            hen: () => {
                for (const at of [0.2, 0.9, 1.6]) tone(62, 40, at, 0.3, 0.6);
                for (const at of [2, 2.2, 2.4])
                    tone(300, 210, at, 0.12, 0.16, 'sawtooth');
                tone(330, 520, 2.6, 0.45, 0.2, 'sawtooth');
            },
        },
    })),
    unvoiced: true,
    Scene,
    Held: Wand,
    Hud,
    Clues,
    Ending,
});
