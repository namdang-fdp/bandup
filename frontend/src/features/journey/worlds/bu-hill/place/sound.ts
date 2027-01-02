/** The noises of the hill: a bad guitar, a pot, a clock, a parrot, and a tune for the morning. */
import type { MoreSound } from '../../../street/engine/noise';

/** A lazy tune in G for walking up and down. */
const MORNING = [
    392, 0, 494, 587, 0, 494, 440, 0, 392, 0, 330, 392, 0, 440, 0, 0, 523, 0,
    494, 440, 0, 392, 440, 0, 494, 0, 392, 330, 0, 294, 0, 0,
];
/** On tiptoe, in A minor: much silence between the notes. */
const TIPTOE = [
    220, 0, 0, 262, 0, 0, 330, 0, 0, 311, 0, 0, 0, 0, 0, 0, 220, 0, 0, 262, 0,
    0, 349, 0, 0, 330, 0, 0, 0, 165, 0, 0,
];
const MARCH = [
    440, 0, 440, 523, 0, 494, 440, 0, 392, 0, 392, 440, 494, 0, 0, 0, 440, 0,
    440, 523, 0, 587, 659, 0, 587, 523, 494, 392, 440, 0, 0, 0,
];
/** Running after something, in D. */
const CART = [
    587, 0, 587, 659, 740, 0, 587, 0, 880, 0, 740, 659, 587, 0, 494, 0, 554, 0,
    554, 587, 659, 0, 440, 0, 740, 659, 587, 554, 587, 0, 0, 0,
];
const CART_LOW = [147, 220, 147, 220, 123, 185, 110, 165];
const STEPS = [98, 0, 147, 0, 131, 0, 147, 0, 110, 0, 165, 0, 147, 0, 185, 0];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        // Two strings are wrong
        strum: () => {
            for (const [i, f] of [196, 233, 311, 370, 466].entries())
                tone(f, f * 0.99, i * 0.045, 0.7, 0.13, 'triangle');
        },
        // And once somebody can play it
        chord: () => {
            for (const [i, f] of [196, 247, 294, 392, 494].entries())
                tone(f, f, i * 0.05, 1.2, 0.13, 'triangle');
        },
        bubble: () => {
            for (let i = 0; i < 5; i++)
                tone(180 + i * 40, 420 + i * 30, i * 0.09, 0.07, 0.16);
        },
        alarm: () => {
            for (let i = 0; i < 8; i++)
                tone(
                    i % 2 ? 1760 : 1480,
                    i % 2 ? 1760 : 1480,
                    i * 0.07,
                    0.06,
                    0.09,
                    'square',
                );
        },
        slip: () => tone(520, 160, 0, 0.35, 0.22, 'triangle'),
        cloth: () => {
            hiss('bandpass', 700, 2200, 0.25, 0.35);
            tone(140, 70, 0.16, 0.14, 0.4);
        },
        // Somebody puts a cover over the road
        cover: () => {
            hiss('bandpass', 500, 1800, 0.4, 0.45);
            for (const [i, f] of [523, 659, 784].entries())
                tone(f, f, 0.2 + i * 0.09, 0.4, 0.12);
        },
        thunder: () => {
            hiss('lowpass', 500, 70, 1.6, 0.7);
            tone(70, 34, 0, 1.2, 0.5);
        },
        squawk: () => {
            tone(900, 1500, 0, 0.09, 0.16, 'sawtooth');
            tone(1500, 700, 0.09, 0.18, 0.16, 'sawtooth');
        },
        // Somebody calls into a well, and it answers twice
        echo: () => {
            for (const [i, v] of [0.2, 0.09, 0.04].entries())
                tone(440, 330, i * 0.42, 0.3, v, 'triangle');
        },
        bell: () => {
            for (const d of [0, 0.16]) tone(2093, 2093, d, 0.3, 0.1);
        },
        // Tins on a string, or one under your foot
        tin: () => {
            for (const [i, f] of [1900, 1450, 2300, 1250].entries())
                tone(f, f * 0.8, i * 0.06, 0.08, 0.14, 'square');
        },
        clang: () => {
            tone(420, 400, 0, 0.9, 0.34, 'triangle');
            tone(1130, 1100, 0, 0.5, 0.16, 'square');
        },
        squeak: () => {
            tone(700, 1700, 0, 0.12, 0.25, 'triangle');
            tone(1500, 800, 0.15, 0.16, 0.22, 'triangle');
        },
        flap: () => {
            for (const d of [0, 0.12, 0.24, 0.36])
                hiss('bandpass', 500, 1300, 0.09, 0.3, d);
        },
        // The cart over the stones
        rattle: () => {
            for (let i = 0; i < 7; i++) {
                tone(190 + (i % 3) * 45, 120, i * 0.08, 0.05, 0.2, 'square');
                hiss('lowpass', 900, 300, 0.05, 0.3, i * 0.08);
            }
        },
        // A train, far away, where no train can be
        whistle: () => {
            for (const f of [587, 740, 880]) {
                tone(f, f * 0.98, 0, 0.9, 0.1, 'triangle');
                tone(f, f * 0.94, 1.05, 1.5, 0.12, 'triangle');
            }
            hiss('lowpass', 500, 200, 2, 0.16);
        },
        water: () => hiss('bandpass', 1600, 2600, 0.8, 0.25),
        slosh: () => hiss('bandpass', 400, 1100, 0.3, 0.4),
    },
    tunes: {
        // A stubborn march for a stubborn parrot
        seeds: {
            half: 0.17,
            note(step, at) {
                const tune = MARCH[step % MARCH.length];
                if (tune) pluck(tune, at, 0.26, 0.07, 'square');
                if (step % 2 === 0)
                    pluck(step % 8 < 4 ? 110 : 98, at, 0.2, 0.12, 'triangle');
            },
        },
        cart: {
            half: 0.14,
            note(step, at) {
                const tune = CART[step % CART.length];
                if (tune) pluck(tune, at, 0.24, 0.07, 'triangle');
                if (step % 2 === 0)
                    pluck(
                        CART_LOW[(step / 2) % CART_LOW.length],
                        at,
                        0.22,
                        0.1,
                        'sine',
                    );
            },
        },
        sneak: {
            half: 0.2,
            note(step, at) {
                const tune = TIPTOE[step % TIPTOE.length];
                if (tune) pluck(tune, at, 0.22, 0.09, 'triangle');
                if (step % 16 === 0) pluck(110, at, 0.4, 0.1, 'sine');
            },
        },
        morning: {
            half: 0.24,
            note(step, at) {
                const tune = MORNING[step % MORNING.length];
                const low = STEPS[step % STEPS.length];
                if (tune) pluck(tune, at, 0.5, 0.07, 'triangle');
                if (low) pluck(low, at, 0.6, 0.1, 'sine');
            },
        },
    },
});
