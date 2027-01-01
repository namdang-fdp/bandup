'use client';

/** Chapter 3, As small as a finger: bigger than, as big as, the biggest. */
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
    place: 'play-3',
    title: { en: 'As small as a finger', vi: 'Nhỏ bằng ngón tay' },
    map,
    tip,
    grammar,
    store,
    start: (emit) => createRun(store.load(), emit, isCalm()),
    restart: () => store.save(fresh()),
    direct,
    sound: soundWith(({ tone, hiss }) => ({
        noises: {
            // A hen as big as a house
            cluck: () => {
                for (const at of [0, 0.22, 0.44])
                    tone(280, 190, at, 0.12, 0.16, 'sawtooth');
                tone(300, 470, 0.66, 0.4, 0.18, 'sawtooth');
            },
            // And as small as a chick
            chirp: () => {
                for (const at of [0, 0.16, 0.32])
                    tone(1500, 2200, at, 0.09, 0.1, 'sine');
            },
            hiccup: () => {
                tone(420, 760, 0, 0.09, 0.2, 'sine');
                for (let i = 0; i < 4; i++)
                    tone(
                        600 + i * 140,
                        900 + i * 160,
                        0.2 + i * 0.12,
                        0.08,
                        0.09,
                    );
            },
            crumble: () => {
                hiss('lowpass', 900, 180, 0.8, 0.5);
                tone(90, 45, 0, 0.5, 0.4, 'triangle');
            },
            bump: () => tone(190, 70, 0, 0.22, 0.5, 'triangle'),
            snap: () => {
                hiss('highpass', 2600, 1400, 0.08, 0.5);
                tone(900, 160, 0, 0.12, 0.4, 'square');
            },
            rumble: () => {
                hiss('lowpass', 260, 90, 3, 0.6);
                for (let i = 0; i < 7; i++)
                    tone(72, 44, i * 0.4, 0.35, 0.4, 'triangle');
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
