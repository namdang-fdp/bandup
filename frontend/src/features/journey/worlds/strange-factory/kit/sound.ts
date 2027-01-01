/** What a factory sounds like at night, and four tunes for it. */
import type { MoreSound } from '../../../street/engine/noise';

/** Machines that count to four. */
const WORK = [98, 0, 98, 147, 0, 98, 131, 0, 98, 0, 98, 147, 165, 147, 131, 0];
const TINK = [0, 0, 784, 0, 0, 0, 659, 0, 0, 0, 784, 0, 880, 0, 659, 0];
const SNEAK = [110, 0, 0, 0, 104, 0, 0, 0, 98, 0, 0, 0, 104, 0, 117, 0];
const RUN = [
    110, 110, 220, 110, 131, 131, 262, 131, 147, 147, 294, 147, 131, 131, 262,
    123,
];
const LEAD = [
    880, 0, 988, 1047, 0, 988, 880, 0, 784, 0, 880, 988, 0, 784, 659, 0,
];
/** An old machine that loves big words. */
const GRAND = [73, 0, 110, 0, 147, 0, 110, 0, 69, 0, 110, 0, 139, 0, 110, 0];
const SPEECH = [
    587, 0, 0, 587, 698, 0, 659, 0, 587, 0, 554, 0, 587, 0, 0, 0, 784, 0, 0,
    784, 880, 0, 784, 0, 698, 0, 659, 0, 587, 0, 0, 0,
];
const DAWN = [523, 0, 659, 0, 784, 0, 1047, 0, 988, 0, 784, 0, 659, 0, 784, 0];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        buzz: () => {
            tone(208, 196, 0, 0.3, 0.14, 'sawtooth');
            tone(147, 139, 0.02, 0.36, 0.13, 'square');
        },
        pull: () => {
            hiss('bandpass', 700, 2200, 0.16, 0.35);
            tone(180, 90, 0.14, 0.14, 0.5);
        },
        clank: () => {
            for (const [f, d] of [
                [620, 0],
                [930, 0.01],
                [410, 0.09],
            ])
                tone(f, f * 0.96, d, 0.22, 0.09, 'triangle');
            tone(140, 60, 0, 0.1, 0.5);
        },
        locked: () => {
            for (const d of [0, 0.13, 0.26]) {
                tone(240, 150, d, 0.07, 0.28, 'triangle');
                hiss('bandpass', 2400, 1600, 0.05, 0.28, d);
            }
        },
        // The loudspeaker clears its throat
        speaker: () => {
            tone(740, 740, 0, 0.12, 0.1, 'square');
            tone(988, 988, 0.14, 0.2, 0.1, 'square');
        },
        siren: () => {
            for (const d of [0, 0.7, 1.4]) {
                tone(520, 900, d, 0.34, 0.12, 'sawtooth');
                tone(900, 520, d + 0.34, 0.34, 0.12, 'sawtooth');
            }
        },
        fold: () => {
            hiss('lowpass', 1600, 300, 0.7, 0.4);
            tone(320, 110, 0, 0.7, 0.1, 'sawtooth');
            tone(120, 60, 0.7, 0.12, 0.5);
        },
        print: () => {
            for (let i = 0; i < 9; i++)
                hiss(
                    'bandpass',
                    2600 + (i % 3) * 500,
                    2400,
                    0.05,
                    0.26,
                    i * 0.08,
                );
            tone(1319, 1319, 0.8, 0.4, 0.06);
        },
        steam: () => hiss('highpass', 3600, 1800, 1.5, 0.45),
        spray: () => hiss('bandpass', 3000, 1600, 0.6, 0.45),
        pop: () => {
            tone(300, 700, 0, 0.09, 0.25);
            hiss('bandpass', 1800, 900, 0.1, 0.3);
        },
        bip: () => {
            tone(880, 1320, 0, 0.09, 0.14, 'square');
            tone(1100, 1760, 0.16, 0.12, 0.12, 'square');
        },
        lever: () => {
            tone(260, 180, 0, 0.16, 0.2, 'sawtooth');
            tone(110, 55, 0.16, 0.14, 0.7);
        },
        roll: () => {
            hiss('lowpass', 420, 300, 0.24, 0.5);
            tone(70, 62, 0, 0.22, 0.2, 'sawtooth');
        },
        lights: () => {
            tone(1400, 1400, 0, 0.05, 0.1, 'square');
            tone(1400, 1400, 0.12, 0.05, 0.1, 'square');
        },
        caught: () => {
            tone(392, 392, 0, 0.12, 0.2, 'square');
            tone(294, 262, 0.14, 0.4, 0.2, 'square');
        },
        cough: () => {
            for (const d of [0, 0.24, 0.42]) {
                hiss('bandpass', 1500, 500, 0.13, 0.5, d);
                tone(170, 90, d, 0.12, 0.25, 'sawtooth');
            }
        },
        slide: () => {
            hiss('bandpass', 900, 3200, 0.5, 0.35);
            tone(900, 300, 0, 0.5, 0.08, 'triangle');
        },
        bump: () => {
            tone(150, 50, 0, 0.2, 0.8);
            hiss('lowpass', 1400, 200, 0.18, 0.6);
        },
        shield: () => {
            tone(1245, 1180, 0, 0.7, 0.2, 'triangle');
            tone(2490, 2300, 0, 0.35, 0.07);
            tone(140, 60, 0, 0.14, 0.7);
        },
        honk: () => {
            tone(294, 290, 0, 0.5, 0.16, 'sawtooth');
            tone(370, 365, 0, 0.5, 0.12, 'sawtooth');
        },
        fanfare: () => {
            for (const [i, f] of [523, 659, 784, 1047, 784, 1047].entries())
                tone(f, f, i * 0.14, 0.5, 0.12, 'triangle');
        },
        flutter: () => {
            for (let i = 0; i < 5; i++)
                hiss('bandpass', 2000 + i * 300, 3400, 0.07, 0.22, i * 0.07);
        },
    },
    tunes: {
        work: {
            half: 0.2,
            note(step, at) {
                const low = WORK[step % WORK.length];
                if (low) pluck(low, at, 0.18, 0.26, 'triangle');
                const high = TINK[step % TINK.length];
                if (high && step >= 16) pluck(high, at, 0.4, 0.05, 'sine');
            },
        },
        sneak: {
            half: 0.26,
            note(step, at) {
                const low = SNEAK[step % SNEAK.length];
                if (low) pluck(low, at, 0.5, 0.3, 'triangle');
                if (step % 8 === 6) pluck(1568, at, 0.12, 0.025, 'square');
            },
        },
        rush: {
            half: 0.15,
            note(step, at) {
                pluck(RUN[step % RUN.length], at, 0.14, 0.26, 'triangle');
                const high = LEAD[(step >> 1) % LEAD.length];
                if (high && step % 2 === 0 && step >= 32)
                    pluck(high, at, 0.2, 0.05, 'square');
            },
        },
        grand: {
            half: 0.19,
            note(step, at) {
                const low = GRAND[step % GRAND.length];
                if (low) pluck(low, at, 0.3, 0.32, 'triangle');
                const high = SPEECH[step % SPEECH.length];
                if (high && step >= 32) pluck(high, at, 0.3, 0.05, 'sawtooth');
            },
        },
        dawn: {
            half: 0.3,
            note(step, at) {
                const high = DAWN[step % DAWN.length];
                if (high) pluck(high, at, 1.1, 0.09, 'sine');
                if (step % 8 === 0)
                    pluck(
                        [131, 98, 110, 87][(step >> 3) % 4],
                        at,
                        2.2,
                        0.14,
                        'sine',
                    );
            },
        },
    },
});
