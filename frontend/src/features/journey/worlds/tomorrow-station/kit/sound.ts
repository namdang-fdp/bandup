/** What is heard in this world: a loudspeaker, a big clock, paper, and tunes like an old radio. */
import type { MoreSound } from '../../../street/engine/noise';

/** Before something begins. Broad and friendly. */
const SQUARE = [
    523, 0, 659, 0, 784, 0, 659, 0, 587, 0, 698, 0, 880, 0, 698, 0, 523, 0, 659,
    0, 784, 0, 1047, 0, 988, 0, 784, 0, 659, 0, 587, 0,
];
const SQUARE_LOW = [131, 196, 147, 220, 131, 196, 196, 147];
const HURRY = [
    659, 659, 0, 659, 784, 0, 659, 0, 587, 587, 0, 587, 698, 0, 587, 0,
];
/** In the dark, on soft feet. */
const DARK = [147, 0, 0, 175, 0, 0, 165, 0, 147, 0, 139, 0, 0, 110, 0, 0];
const DAWN = [
    392, 0, 494, 587, 0, 494, 440, 0, 523, 659, 0, 523, 494, 0, 587, 784, 0,
    587, 523, 0, 440, 392, 0, 0,
];
const RUN = [
    440, 0, 440, 523, 0, 440, 659, 0, 587, 0, 523, 494, 0, 440, 392, 0,
];
const STORM = [110, 110, 220, 110, 131, 110, 208, 196];
const STORM_HIGH = [
    880, 0, 0, 831, 0, 0, 880, 0, 1047, 0, 0, 988, 0, 831, 0, 0,
];
const HOME = [
    523, 659, 784, 0, 1047, 0, 784, 0, 698, 880, 1047, 0, 784, 0, 0, 0,
];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        bell: () => {
            for (let i = 0; i < 3; i++) {
                tone(880, 876, i * 0.5, 1.1, 0.2);
                tone(1760, 1752, i * 0.5, 0.7, 0.07);
            }
        },
        /** One stroke of nine. */
        strike: () => {
            tone(440, 438, 0, 1.3, 0.24);
            tone(880, 876, 0, 0.8, 0.12);
            tone(1320, 1310, 0, 0.4, 0.05);
        },
        /** The loudspeaker looks for its station. */
        fizz: () => {
            hiss('bandpass', 1200, 3400, 0.5, 0.35);
            tone(420, 900, 0.1, 0.35, 0.05, 'sawtooth');
            hiss('highpass', 2500, 1800, 0.4, 0.25, 0.5);
        },
        tick: () => tone(1900, 1200, 0, 0.04, 0.16, 'square'),
        /** The sun goes round in a second. */
        turnDay: () => {
            for (let i = 0; i < 9; i++)
                tone(
                    520 + i * 95,
                    560 + i * 95,
                    i * 0.07,
                    0.09,
                    0.09,
                    'triangle',
                );
            hiss('bandpass', 500, 3200, 0.7, 0.2);
        },
        paper: () => {
            hiss('highpass', 3600, 2400, 0.09, 0.3);
            hiss('highpass', 2800, 4200, 0.12, 0.25, 0.1);
        },
        /** Somebody eats a newspaper. */
        munch: () => {
            for (const at of [0, 0.16, 0.32])
                hiss('bandpass', 2400, 1300, 0.08, 0.16, at);
        },
        bulb: () => {
            tone(880, 1320, 0, 0.12, 0.12, 'triangle');
            tone(1760, 1760, 0.1, 0.35, 0.07);
        },
        spark: () => {
            hiss('highpass', 5200, 2600, 0.14, 0.5);
            tone(160, 70, 0, 0.18, 0.16, 'sawtooth');
        },
        giggle: () => {
            for (const [i, f] of [740, 880, 700, 840, 660].entries())
                tone(f, f * 1.2, i * 0.11, 0.08, 0.07, 'triangle');
        },
        fold: () => {
            for (let i = 0; i < 5; i++)
                hiss('highpass', 3000 + i * 400, 2400, 0.07, 0.35, i * 0.12);
            tone(300, 900, 0.65, 0.4, 0.08, 'triangle');
        },
        plane: () => hiss('bandpass', 900, 3000, 0.45, 0.28),
        hit: () => {
            hiss('lowpass', 1500, 200, 0.2, 0.7);
            tone(200, 90, 0, 0.2, 0.3);
        },
        back: () => {
            for (let i = 0; i < 6; i++)
                tone(
                    900 - i * 110,
                    860 - i * 110,
                    i * 0.06,
                    0.07,
                    0.09,
                    'triangle',
                );
        },
        power: () => {
            tone(60, 240, 0, 1.1, 0.2, 'sawtooth');
            tone(523, 523, 0.9, 0.5, 0.12, 'triangle');
            tone(784, 784, 1, 0.6, 0.12, 'triangle');
        },
        growl: () => {
            hiss('lowpass', 900, 250, 0.8, 0.5);
            tone(120, 70, 0, 0.8, 0.22, 'sawtooth');
        },
    },
    tunes: {
        square: {
            half: 0.24,
            note(step, at) {
                const high = SQUARE[step % SQUARE.length];
                if (high) pluck(high, at, 0.45, 0.05, 'triangle');
                if (step % 4 === 0)
                    pluck(SQUARE_LOW[(step / 4) % 8], at, 0.5, 0.11, 'sine');
            },
        },
        hurry: {
            half: 0.16,
            note(step, at) {
                const high = HURRY[step % HURRY.length];
                if (high) pluck(high, at, 0.18, 0.045, 'triangle');
                if (step % 2 === 0)
                    pluck(step % 8 < 4 ? 131 : 147, at, 0.16, 0.13, 'triangle');
            },
        },
        tomorrow: {
            half: 0.3,
            note(step, at) {
                const high = DAWN[step % DAWN.length];
                if (high) pluck(high * 2, at, 1.4, 0.05, 'sine');
                if (step % 6 === 0) pluck(196, at, 1.8, 0.08, 'sine');
            },
        },
        dark: {
            half: 0.3,
            note(step, at) {
                const low = DARK[step % DARK.length];
                if (low) pluck(low, at, 0.5, 0.15, 'triangle');
                if (step % 16 === 10) pluck(587, at, 0.9, 0.025, 'sine');
            },
        },
        dawn: {
            half: 0.2,
            note(step, at) {
                const high = DAWN[step % DAWN.length];
                if (high) pluck(high * 1.5, at, 0.5, 0.05, 'triangle');
                if (step % 3 === 0)
                    pluck(
                        [131, 165, 147, 196][(step / 3) % 4],
                        at,
                        0.3,
                        0.1,
                        'sine',
                    );
            },
        },
        run: {
            half: 0.145,
            note(step, at) {
                const high = RUN[step % RUN.length];
                if (high) pluck(high, at, 0.16, 0.05, 'square');
                pluck(step % 8 < 4 ? 110 : 98, at, 0.13, 0.14, 'triangle');
            },
        },
        storm: {
            half: 0.17,
            note(step, at) {
                pluck(STORM[step % STORM.length], at, 0.18, 0.15, 'triangle');
                const high = STORM_HIGH[step % STORM_HIGH.length];
                if (high && step % 64 >= 16)
                    pluck(high, at, 0.3, 0.035, 'square');
            },
        },
        home: {
            half: 0.26,
            note(step, at) {
                const high = HOME[step % HOME.length];
                if (high) pluck(high, at, 0.8, 0.055, 'triangle');
                if (step % 4 === 0)
                    pluck(
                        [131, 131, 175, 196][(step / 4) % 4],
                        at,
                        0.9,
                        0.1,
                        'sine',
                    );
            },
        },
    },
});
