/** The noises of the forest, and its tunes. All of them are made here; there are no files. */
import type { MoreSound } from '../../../street/engine/noise';

/** A music box in G that never comes home. */
const WALK = [
    392, 0, 494, 587, 0, 494, 440, 0, 523, 0, 587, 659, 0, 587, 494, 0,
];
const LOW = [98, 82.4, 110, 73.4];
/** A march for a goose. */
const MARCH = [
    392, 392, 0, 392, 523, 0, 392, 0, 330, 330, 0, 330, 392, 0, 0, 0,
];
const RUSH = [
    659, 0, 784, 659, 880, 0, 784, 0, 587, 0, 698, 587, 784, 0, 698, 0,
];
/** The tree thinks: two chords that cannot decide. */
const MAYBE = [
    [147, 220, 294, 370],
    [139, 208, 277, 349],
];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        oops: () => {
            tone(330, 262, 0, 0.18, 0.16, 'triangle');
            tone(247, 196, 0.15, 0.3, 0.14, 'triangle');
        },
        whistle: () => {
            tone(1100, 1750, 0, 0.22, 0.13);
            tone(1750, 1320, 0.24, 0.34, 0.13);
            hiss('bandpass', 1900, 2300, 0.5, 0.04);
        },
        fireflies: () =>
            [1319, 1568, 1976, 2349, 2637].forEach((f, i) =>
                tone(f, f, i * 0.09, 0.9, 0.05),
            ),
        open: () => {
            tone(196, 392, 0, 0.3, 0.16, 'triangle');
            tone(294, 587, 0.12, 0.35, 0.12, 'triangle');
        },
        shut: () => tone(420, 150, 0, 0.26, 0.2, 'triangle'),
        slide: () => hiss('bandpass', 2400, 500, 0.5, 0.3),
        vine: () => {
            hiss('bandpass', 700, 1500, 0.22, 0.35);
            tone(140, 190, 0, 0.2, 0.12, 'sawtooth');
        },
        free: () => hiss('bandpass', 1600, 3400, 0.4, 0.3),
        pour: () => {
            hiss('bandpass', 2600, 700, 0.8, 0.6);
            hiss('lowpass', 900, 300, 0.7, 0.5, 0.1);
        },
        bees: () => {
            for (const [f, d] of [
                [233, 0],
                [247, 0.05],
                [220, 0.12],
            ])
                tone(f, f * 1.06, d, 0.9, 0.06, 'sawtooth');
        },
        wood: () => {
            tone(170, 80, 0, 0.16, 0.5, 'triangle');
            tone(220, 110, 0.14, 0.14, 0.35, 'triangle');
            hiss('lowpass', 900, 200, 0.2, 0.4);
        },
        creak: () => {
            tone(190, 300, 0, 0.5, 0.05, 'sawtooth');
            tone(300, 210, 0.5, 0.6, 0.05, 'sawtooth');
        },
        radio: () => {
            hiss('bandpass', 2400, 2100, 0.12, 0.3);
            tone(1400, 1400, 0.1, 0.07, 0.08, 'square');
        },
        gate: () => {
            hiss('lowpass', 500, 1400, 1.4, 0.5);
            tone(90, 60, 0, 0.6, 0.4);
        },
        hop: () => tone(300, 560, 0, 0.12, 0.14, 'triangle'),
        roll: () => {
            for (let i = 0; i < 4; i++)
                tone(150 - i * 14, 80, i * 0.09, 0.1, 0.35, 'triangle');
        },
        munch: () => {
            for (const d of [0, 0.13, 0.26])
                hiss('bandpass', 1800, 900, 0.07, 0.5, d);
        },
        honk: () => {
            for (const d of [0, 0.3]) {
                tone(290, 250, d, 0.2, 0.2, 'sawtooth');
                tone(435, 380, d, 0.2, 0.12, 'square');
            }
        },
        ask: () => tone(260, 400, 0, 0.18, 0.16, 'sawtooth'),
        magic: () => {
            [523, 659, 784, 1047, 1319].forEach((f, i) =>
                tone(f, f * 1.01, i * 0.06, 0.5, 0.08, 'triangle'),
            );
            hiss('highpass', 3000, 7000, 0.5, 0.12);
        },
        fizz: () => {
            tone(660, 180, 0, 0.5, 0.14, 'triangle');
            hiss('lowpass', 2200, 300, 0.4, 0.4);
        },
        bucket: () => {
            for (const d of [0, 0.16, 0.34]) {
                tone(620, 560, d, 0.18, 0.18, 'square');
                hiss('bandpass', 2600, 1900, 0.06, 0.4, d);
            }
        },
        key: () => {
            for (const [f, d] of [
                [2093, 0],
                [2637, 0.1],
                [3136, 0.2],
            ])
                tone(f, f, d, 0.6, 0.08);
        },
        scoop: () => {
            hiss('bandpass', 1400, 700, 0.3, 0.5);
            tone(500, 900, 0.1, 0.2, 0.08);
        },
        douse: () => {
            hiss('highpass', 2500, 5200, 1, 0.45);
            hiss('lowpass', 1200, 300, 0.4, 0.4);
        },
        gust: () => hiss('bandpass', 420, 900, 1.4, 0.5),
        past: () => {
            [880, 740, 587, 440, 294].forEach((f, i) =>
                tone(f, f * 0.8, i * 0.1, 0.7, 0.09),
            );
        },
        bell: () => {
            for (const d of [0, 0.22, 0.44, 0.7])
                for (const f of [1568, 3136])
                    tone(f, f * 0.995, d, 0.7, f > 2000 ? 0.04 : 0.14);
        },
        birds: () => {
            for (let i = 0; i < 7; i++)
                tone(1900 + (i % 3) * 350, 2600, i * 0.08, 0.07, 0.07);
            hiss('bandpass', 1600, 3000, 0.7, 0.3);
        },
        mud: () => {
            tone(150, 60, 0, 0.25, 0.35);
            hiss('lowpass', 800, 250, 0.3, 0.5);
        },
        plank: () => {
            tone(240, 200, 0, 0.1, 0.3, 'triangle');
            tone(520, 520, 0.05, 0.3, 0.08);
        },
        crack: () => {
            hiss('highpass', 1800, 900, 0.12, 0.7);
            tone(210, 70, 0.04, 0.3, 0.3, 'sawtooth');
        },
        rumble: () => {
            tone(52, 38, 0, 1.6, 0.9);
            hiss('lowpass', 260, 90, 1.5, 0.8);
        },
        nuts: () => {
            for (let i = 0; i < 9; i++)
                tone(260 - (i % 4) * 30, 120, i * 0.07, 0.08, 0.3, 'triangle');
        },
        leaves: () => hiss('bandpass', 3000, 1100, 1, 0.45),
        hurt: () => {
            tone(300, 120, 0, 0.25, 0.3, 'triangle');
            hiss('bandpass', 2200, 800, 0.25, 0.5);
        },
        bloom: () =>
            [392, 494, 587, 784, 988, 1175].forEach((f, i) =>
                tone(f, f, i * 0.12, 1.5, 0.08),
            ),
        bus: () => {
            for (const d of [0, 0.34]) {
                tone(349, 349, d, 0.26, 0.14, 'square');
                tone(440, 440, d, 0.26, 0.12, 'square');
            }
        },
    },
    tunes: {
        forest: {
            half: 0.3,
            note(step, at) {
                const high = WALK[step % WALK.length];
                if (high && step % 64 < 48) pluck(high, at, 0.9, 0.05, 'sine');
                if (step % 8 === 0)
                    pluck(LOW[(step >> 3) % 4], at, 1.9, 0.12, 'triangle');
                if (step % 8 === 4)
                    pluck(LOW[(step >> 3) % 4] * 3, at, 0.8, 0.035, 'sine');
            },
        },
        water: {
            half: 0.17,
            note(step, at) {
                pluck(
                    [110, 110, 131, 98][(step >> 3) % 4] *
                        (step % 4 === 2 ? 2 : 1),
                    at,
                    0.14,
                    0.24,
                    'triangle',
                );
                if (step % 4 === 0) pluck(880, at, 0.1, 0.03, 'sine');
            },
        },
        goose: {
            half: 0.2,
            note(step, at) {
                const high = MARCH[step % MARCH.length];
                if (high) pluck(high, at, 0.14, 0.06, 'square');
                if (step % 4 === 0)
                    pluck(step % 8 ? 98 : 131, at, 0.2, 0.22, 'triangle');
            },
        },
        past: {
            half: 0.24,
            note(step, at) {
                const chord = MAYBE[(step >> 4) % 2];
                if (step % 2 === 0)
                    pluck(chord[(step >> 1) % 4] * 2, at, 0.5, 0.05, 'sine');
                if (step % 4 === 0)
                    pluck(chord[0] / 2, at, 0.1, 0.25, 'triangle');
            },
        },
        rush: {
            half: 0.16,
            note(step, at) {
                pluck(
                    [98, 98, 131, 110][(step >> 3) % 4] * (step % 2 ? 2 : 1),
                    at,
                    0.12,
                    0.22,
                    'triangle',
                );
                const high = RUSH[step % RUSH.length];
                if (high && step >= 16) pluck(high, at, 0.16, 0.055, 'square');
            },
        },
        maybe: {
            half: 0.28,
            note(step, at) {
                const chord = MAYBE[(step >> 3) % 2];
                if (step % 8 === 0)
                    pluck(chord[0] / 2, at, 1.8, 0.26, 'triangle');
                pluck(chord[1 + (step % 3)], at, 0.4, 0.05, 'triangle');
                if (step % 16 === 10) pluck(chord[3] * 2, at, 1, 0.05, 'sine');
            },
        },
        flower: {
            half: 0.3,
            note(step, at) {
                const high = [784, 0, 988, 1175, 0, 988, 880, 784][step % 8];
                if (high) pluck(high, at, 1.1, 0.07, 'sine');
                if (step % 8 === 0)
                    for (const f of [98, 147, 196])
                        pluck(
                            f * ((step >> 3) % 2 ? 1.122 : 1),
                            at,
                            2.2,
                            0.08,
                            'triangle',
                        );
            },
        },
    },
});
