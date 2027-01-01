/** The noises and the tune only chapter 3 has. */
import type { MoreSound } from '../../engine/noise';

/** On tiptoe, in D minor: for somebody with a pot of glue. */
const BASS = [73.4, 0, 110, 0, 73.4, 0, 103.8, 98];
const TUNE = [
    587, 0, 0, 698, 0, 659, 587, 0, 440, 0, 0, 554, 0, 587, 0, 0, 587, 0, 0,
    880, 0, 831, 784, 0, 698, 0, 659, 0, 587, 0, 0, 0,
];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        rumble: () => {
            hiss('lowpass', 420, 60, 1.5, 0.9);
            tone(62, 34, 0.05, 1.3, 0.5);
        },
        pour: () => {
            hiss('bandpass', 1500, 2100, 1.4, 0.34);
            hiss('bandpass', 2100, 1400, 1.6, 0.3, 1.1);
        },
        drip: () => tone(1150, 520, 0, 0.13, 0.12),
        gust: () => {
            hiss('bandpass', 300, 1500, 0.6, 0.6);
            tone(620, 380, 0.05, 0.5, 0.05, 'sawtooth');
        },
        slap: () => {
            hiss('lowpass', 1900, 500, 0.07, 0.7);
            hiss('bandpass', 900, 2200, 0.18, 0.2, 0.07);
        },
        laugh: () => {
            for (const [i, f] of [620, 560, 640, 540, 470].entries())
                tone(f * 1.25, f, i * 0.12, 0.1, 0.12, 'triangle');
        },
        grr: () => {
            tone(150, 105, 0, 0.3, 0.16, 'sawtooth');
            tone(220, 130, 0.08, 0.3, 0.1, 'square');
        },
        psst: () => {
            hiss('highpass', 5200, 7200, 0.24, 0.16);
            tone(392, 370, 0.16, 0.3, 0.05, 'triangle');
        },
    },
    tunes: {
        sneak: {
            half: 0.17,
            note(step, at) {
                const low = BASS[step % BASS.length];
                if (low) pluck(low, at, 0.16, 0.3, 'triangle');
                const high = TUNE[step % TUNE.length];
                if (high && step >= 8) pluck(high, at, 0.12, 0.07, 'square');
            },
        },
    },
});
