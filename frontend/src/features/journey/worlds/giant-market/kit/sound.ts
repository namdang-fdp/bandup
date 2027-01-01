/** The noises and the tunes of the market. Chapters add their own. */
import type { MoreSound, SoundKit } from '../../../street/engine/noise';

/** A market song: an accordion, and somebody who taps on a crate. */
const SONG = [
    523, 0, 659, 784, 0, 659, 880, 784, 0, 659, 587, 0, 523, 0, 587, 0, 494, 0,
    587, 698, 0, 587, 784, 698, 0, 587, 523, 0, 494, 0, 392, 0,
];
const LOW = [131, 196, 165, 196, 123, 196, 147, 196];

const market = ({ pluck }: SoundKit) => ({
    half: 0.21,
    note(step: number, at: number) {
        if (step % 4 === 0)
            pluck(LOW[(step >> 2) % LOW.length], at, 0.32, 0.2, 'triangle');
        if (step % 4 === 2) pluck(1400, at, 0.03, 0.03, 'square');
        const high = SONG[step % SONG.length];
        if (high && (step >> 6) % 2 === 1)
            pluck(high, at, 0.3, 0.05, 'triangle');
    },
});
const hurry = ({ pluck }: SoundKit) => ({
    half: 0.155,
    note(step: number, at: number) {
        pluck(
            LOW[(step >> 2) % LOW.length] * (step % 2 ? 2 : 1),
            at,
            0.13,
            0.2,
            'triangle',
        );
        const high = SONG[step % SONG.length];
        if (high) pluck(high * 1.122, at, 0.18, 0.055, 'square');
    },
});

export const soundWith =
    (more: MoreSound = () => ({})): MoreSound =>
    (kit) => {
        const { tone, hiss } = kit;
        const own = more(kit);
        return {
            noises: {
                sparkle: () =>
                    [1319, 1760, 2093, 2637].forEach((f, i) =>
                        tone(f, f * 1.01, i * 0.06, 0.5, 0.07),
                    ),
                fizzle: () => {
                    hiss('highpass', 3000, 900, 0.35, 0.25);
                    tone(300, 130, 0, 0.3, 0.14, 'triangle');
                },
                pick: () => tone(420, 760, 0, 0.1, 0.16, 'triangle'),
                plop: () => {
                    tone(260, 90, 0, 0.16, 0.4);
                    hiss('lowpass', 900, 250, 0.18, 0.3);
                },
                slip: () => tone(500, 1500, 0, 0.35, 0.16, 'triangle'),
                roll: () => {
                    for (let i = 0; i < 8; i++)
                        tone(90, 60, i * 0.14, 0.1, 0.28);
                },
                pour: () => hiss('highpass', 5200, 3000, 1.1, 0.3),
                stick: () => hiss('bandpass', 1900, 3400, 0.12, 0.3),
                bake: () => {
                    hiss('bandpass', 700, 2200, 1.4, 0.25);
                    tone(2093, 2093, 1.5, 1.2, 0.12);
                },
                burp: () => {
                    tone(130, 62, 0, 0.34, 0.34, 'sawtooth');
                    tone(75, 52, 0.06, 0.36, 0.3);
                },
                deflate: () => {
                    hiss('bandpass', 2400, 500, 0.7, 0.24);
                    tone(520, 170, 0, 0.6, 0.06, 'triangle');
                },
                ...own.noises,
            },
            tunes: { market: market(kit), hurry: hurry(kit), ...own.tunes },
        };
    };
