'use client';

/** Chapter 4, The falling roof: too much, not enough, and everybody has to get out. */
import { defineChapter } from '../../../street/chapter';
import { isCalm } from '../kit/calm';
import { soundWith } from '../kit/sound';
import { direct } from './direct';
import { Clues, Ending, Hud } from './hud';
import { map } from './map';
import { createRun, fresh, store } from './run';
import { Held, Scene } from './scene';
import { grammar, tip } from './talk';

export const chapter = defineChapter({
    place: 'play-4',
    title: { en: 'The falling roof', vi: 'Mái chợ thấp dần' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, isCalm()),
    restart: () => store.save(fresh()),
    direct,
    sound: soundWith(({ tone, hiss }) => ({
        noises: {
            rumble: () => {
                hiss('lowpass', 260, 90, 1.6, 0.6);
                for (let i = 0; i < 4; i++)
                    tone(72, 44, i * 0.35, 0.35, 0.4, 'triangle');
            },
            // Old beams
            creak: () => {
                tone(150, 210, 0, 0.4, 0.14, 'sawtooth');
                tone(190, 130, 0.35, 0.5, 0.14, 'sawtooth');
            },
            thump: () => {
                tone(110, 38, 0, 0.45, 0.6, 'triangle');
                hiss('lowpass', 500, 120, 0.5, 0.5);
            },
            smash: () => {
                hiss('highpass', 3200, 1500, 0.2, 0.35);
                for (const at of [0, 0.06, 0.13])
                    tone(1900 - at * 3000, 1400, at, 0.1, 0.08, 'sine');
            },
            hiccup: () => {
                tone(420, 760, 0, 0.09, 0.2, 'sine');
                tone(600, 900, 0.2, 0.08, 0.1);
            },
            // Turn the words around!
            whine: () => tone(520, 330, 0, 0.7, 0.16, 'sawtooth'),
            unlock: () => {
                tone(900, 700, 0, 0.05, 0.25, 'square');
                tone(160, 110, 0.15, 0.6, 0.16, 'sawtooth');
            },
            pages: () => {
                for (const at of [0, 0.12, 0.24, 0.36])
                    hiss('highpass', 1800, 900, 0.1, 0.3 - at * 0.3, at);
            },
            whoosh: () => hiss('bandpass', 300, 1500, 2.2, 0.45),
        },
    })),
    unvoiced: true,
    Scene,
    Held,
    Hud,
    Clues,
    Ending,
});
