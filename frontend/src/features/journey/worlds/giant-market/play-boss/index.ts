'use client';

/** The boss, the Blank Page: every sentence you write on it takes a part of its power. */
import { defineChapter } from '../../../street/chapter';
import { isCalm } from '../kit/calm';
import { soundWith } from '../kit/sound';
import { direct } from './direct';
import { film } from './film';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun, fresh, store } from './run';
import { Held, Scene } from './scene';
import { grammar, tip } from './talk';

export const chapter = defineChapter({
    place: 'boss',
    title: { en: 'The Blank Page', vi: 'Trang Giấy Trắng' },
    map,
    film,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, isCalm()),
    restart: () => store.save(fresh()),
    direct,
    sound: soundWith(({ tone, hiss }) => ({
        noises: {
            rustle: () => {
                for (const at of [0, 0.1, 0.22])
                    hiss('highpass', 1600, 900, 0.14, 0.28 - at * 0.5, at);
            },
            fold: () => {
                for (const at of [0, 0.14, 0.28, 0.42])
                    hiss('bandpass', 2400, 1200, 0.07, 0.35, at);
                hiss('bandpass', 300, 1100, 0.9, 0.3);
            },
            paper: () => hiss('bandpass', 1400, 500, 0.16, 0.5),
            rub: () => {
                for (const at of [0, 0.09])
                    hiss('bandpass', 700 + at * 2000, 400, 0.08, 0.4, at);
            },
            splat: () => {
                tone(260, 70, 0, 0.14, 0.4, 'sine');
                hiss('lowpass', 900, 200, 0.16, 0.35);
            },
            // A typewriter
            print: () => {
                for (let i = 0; i < 7; i++)
                    tone(
                        1500 + (i % 3) * 200,
                        900,
                        i * 0.07,
                        0.03,
                        0.14,
                        'square',
                    );
                tone(1900, 1900, 0.58, 0.4, 0.14, 'sine');
            },
            pick: () => tone(520, 880, 0, 0.09, 0.2, 'sine'),
            throw: () => hiss('bandpass', 400, 1500, 0.35, 0.35),
            slips: () => tone(700, 260, 0, 0.3, 0.2, 'sine'),
            cheer: () => {
                for (const [i, f] of [523, 659, 784, 1046].entries())
                    tone(f, f, i * 0.09, 0.35, 0.16, 'triangle');
                hiss('bandpass', 900, 1300, 1.2, 0.12);
            },
            speaker: () => {
                hiss('bandpass', 1200, 1200, 0.5, 0.25);
                tone(880, 880, 0.15, 0.25, 0.14, 'square');
                tone(660, 660, 0.42, 0.3, 0.14, 'square');
            },
        },
    })),
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending,
});
