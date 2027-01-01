/** Everything the theatre makes: a clown horn, a broken piano, four tunes and a birthday. */
import type { MoreSound } from '../../engine/noise';

/** On tiptoe, in the dark. */
const TOES = [110, 0, 0, 131, 0, 0, 123, 0, 110, 0, 0, 98, 0, 104, 0, 0];
/** A waltz for a fox: one low, two high. */
const WALTZ = [
    [147, 349, 440],
    [147, 349, 440],
    [110, 330, 392],
    [110, 330, 392],
    [117, 349, 466],
    [98, 294, 466],
    [110, 277, 392],
    [147, 349, 440],
];
const SLY = [
    587, 0, 0, 698, 0, 659, 587, 0, 0, 440, 0, 0, 554, 0, 0, 659, 0, 554, 587,
    0, 0, 0, 0, 0, 698, 0, 0, 784, 0, 698, 587, 0, 0, 466, 0, 0, 440, 0, 466,
    440, 0, 392, 349, 0, 0, 0, 0, 0,
];
const ANGRY = [73, 73, 147, 73, 87, 73, 147, 139];
/** Everybody knows this one. Notes with their length in half beats. */
const BIRTHDAY: readonly (readonly [number, number])[] = [
    [392, 1],
    [392, 1],
    [440, 2],
    [392, 2],
    [523, 2],
    [494, 4],
    [392, 1],
    [392, 1],
    [440, 2],
    [392, 2],
    [587, 2],
    [523, 4],
    [392, 1],
    [392, 1],
    [784, 2],
    [659, 2],
    [523, 2],
    [494, 2],
    [440, 2],
    [698, 1],
    [698, 1],
    [659, 2],
    [523, 2],
    [587, 2],
    [523, 4],
];
const SONG = BIRTHDAY.flatMap(([f, n]) => [
    f,
    ...Array.from({ length: n - 1 }, () => 0),
]);
/** One low note and two chords for every bar after the first two notes. */
const UNDER = [131, 98, 98, 131, 131, 175, 98, 131];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        bell: () => {
            for (const [f, v] of [
                [1568, 0.16],
                [3136, 0.05],
                [4186, 0.03],
            ])
                tone(f, f * 0.995, 0, 1.4, v);
        },
        creak: () => {
            tone(190, 330, 0, 0.5, 0.06, 'sawtooth');
            tone(330, 240, 0.5, 0.6, 0.05, 'sawtooth');
            tone(110, 60, 1.05, 0.12, 0.4);
        },
        lamp: () => {
            tone(140, 60, 0, 0.1, 0.6);
            hiss('bandpass', 3000, 1800, 0.06, 0.5);
            tone(118, 120, 0.05, 0.5, 0.06, 'sawtooth');
        },
        // A clown with a rubber ball
        horn: () => {
            for (const d of [0, 0.32]) {
                tone(330, 300, d, 0.24, 0.24, 'sawtooth');
                tone(415, 370, d, 0.24, 0.16, 'square');
            }
        },
        rope: () => {
            hiss('bandpass', 900, 2400, 0.16, 0.3);
            tone(240, 120, 0.1, 0.16, 0.3, 'triangle');
        },
        buzz: () => {
            tone(208, 196, 0, 0.34, 0.16, 'sawtooth');
            tone(147, 139, 0.02, 0.4, 0.16, 'square');
        },
        stamp: () => {
            tone(150, 60, 0, 0.14, 0.6);
            for (const [i, f] of [784, 988, 1319].entries())
                tone(f, f, 0.12 + i * 0.08, 0.5, 0.1);
        },
        page: () => hiss('bandpass', 1800, 3600, 0.16, 0.3),
        thud: () => {
            tone(120, 42, 0, 0.2, 0.8);
            hiss('lowpass', 900, 200, 0.16, 0.5);
        },
        puff: () => hiss('lowpass', 2200, 300, 0.4, 0.5),
        dizzy: () => {
            for (const [i, f] of [1175, 988, 1319, 880, 1175].entries())
                tone(f, f * 1.08, i * 0.13, 0.2, 0.08, 'triangle');
        },
        burn: () => {
            hiss('bandpass', 1200, 4200, 1.4, 0.25);
            for (const d of [0.1, 0.3, 0.42, 0.7, 0.95])
                hiss('highpass', 4200, 6500, 0.04, 0.4, d);
        },
        boing: () => {
            for (let i = 0; i < 5; i++)
                tone(
                    190 + i * 40,
                    420 - i * 30,
                    i * 0.11,
                    0.12,
                    0.2 - i * 0.03,
                    'triangle',
                );
        },
        // Somebody climbs over a piano
        keys: () => {
            for (const [i, f] of [
                262, 294, 277, 349, 330, 392, 466,
            ].entries()) {
                tone(f, f, i * 0.085, 0.5, 0.11, 'triangle');
                tone(f * 2, f * 2, i * 0.085, 0.25, 0.04);
            }
        },
        switch: () => {
            tone(160, 60, 0, 0.09, 0.7);
            tone(520, 40, 0.06, 1.1, 0.12, 'sawtooth');
        },
        // A whole street that shouts at once
        surprise: () => {
            hiss('bandpass', 900, 1700, 1.1, 0.5);
            for (const f of [262, 330, 392, 523, 659])
                tone(f * 0.94, f, 0, 1.2, 0.11, 'sawtooth');
            for (const d of [0.1, 0.26, 0.4, 0.62, 0.8])
                hiss('highpass', 2600, 1200, 0.07, 0.6, d);
        },
        tada: () => {
            for (const [i, f] of [392, 523, 659, 784].entries())
                tone(f, f, i * 0.09, 0.3, 0.13, 'triangle');
            for (const f of [523, 659, 784, 1047])
                tone(f, f, 0.4, 1.3, 0.1, 'triangle');
        },
        tin: () => {
            tone(1245, 1200, 0, 0.5, 0.12, 'square');
            tone(1865, 1800, 0.02, 0.7, 0.06);
        },
    },
    tunes: {
        wings: {
            half: 0.25,
            note(step, at) {
                const low = TOES[step % TOES.length];
                if (low) pluck(low, at, 0.16, 0.2, 'triangle');
                if (step % 32 === 20) pluck(622, at, 0.5, 0.03, 'sine');
                if (step % 32 === 22) pluck(587, at, 0.7, 0.03, 'sine');
            },
        },
        duel: {
            half: 0.19,
            note(step, at) {
                const bar = WALTZ[Math.floor(step / 6) % WALTZ.length];
                const beat = step % 6;
                if (beat === 0) pluck(bar[0], at, 0.34, 0.26, 'triangle');
                if (beat === 2 || beat === 4)
                    for (const f of bar.slice(1))
                        pluck(f, at, 0.13, 0.05, 'square');
                const high = SLY[step % SLY.length];
                if (high && step >= 48) pluck(high, at, 0.3, 0.07, 'sawtooth');
            },
        },
        last: {
            half: 0.15,
            note(step, at) {
                pluck(ANGRY[step % ANGRY.length], at, 0.13, 0.32, 'sawtooth');
                if (step % 4 === 2) pluck(1800, at, 0.03, 0.07, 'square');
                const high = [0, 587, 622, 587, 0, 554, 587, 440][
                    (step >> 1) % 8
                ];
                if (high && step % 2 === 0 && step >= 16)
                    pluck(high, at, 0.24, 0.06, 'square');
            },
        },
        party: {
            half: 0.24,
            note(step, at) {
                const now = step % SONG.length;
                const high = SONG[now];
                if (high) {
                    pluck(high, at, 0.55, 0.15, 'triangle');
                    pluck(high * 2, at, 0.4, 0.05, 'sine');
                }
                const beat = (now + SONG.length - 2) % SONG.length;
                const low = UNDER[Math.floor(beat / 6) % UNDER.length];
                if (beat % 6 === 0) pluck(low, at, 0.4, 0.2, 'triangle');
                else if (beat % 2 === 0)
                    for (const k of [2.52, 3])
                        pluck(low * k, at, 0.16, 0.05, 'square');
            },
        },
    },
});
