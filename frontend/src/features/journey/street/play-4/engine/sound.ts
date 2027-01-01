/** The noises of the tape and of the storm, and two tunes. */
import type { MoreSound } from '../../engine/noise';

/** The tape hums, and one note comes back again and again. */
const HUM = [110, 110, 131, 98];
const BELL = [880, 0, 0, 0, 659, 0, 0, 784, 0, 0, 0, 0, 587, 0, 0, 0];
/** On tiptoe. */
const TOES = [147, 0, 175, 0, 165, 0, 147, 139, 147, 0, 196, 0, 175, 0, 165, 0];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        tick: () => tone(1500, 1100, 0, 0.03, 0.05, 'square'),
        static: () => {
            hiss('bandpass', 1800, 5200, 0.5, 0.5);
            tone(900, 160, 0, 0.5, 0.1, 'sawtooth');
        },
        crack: () => {
            for (const d of [0, 0.07, 0.16])
                hiss('highpass', 3000, 6000, 0.09, 0.6, d);
            tone(700, 120, 0.02, 0.5, 0.18, 'sawtooth');
        },
        stamp: () => {
            tone(150, 60, 0, 0.14, 0.6);
            for (const [i, f] of [784, 988, 1319].entries())
                tone(f, f, 0.12 + i * 0.08, 0.5, 0.1);
        },
        // Half a snore that goes wrong
        snort: () => {
            tone(90, 150, 0, 0.35, 0.3, 'sawtooth');
            hiss('bandpass', 500, 1300, 0.3, 0.3);
            tone(330, 494, 0.4, 0.3, 0.14, 'triangle');
        },
        blip: () => {
            tone(988, 988, 0, 0.12, 0.14, 'triangle');
            tone(1319, 1319, 0.12, 0.4, 0.14, 'triangle');
        },
        thunder: () => {
            hiss('lowpass', 900, 90, 2.2, 1);
            hiss('lowpass', 300, 60, 2.6, 0.9, 0.25);
            tone(70, 34, 0, 1.9, 0.7);
        },
        burn: () => {
            hiss('bandpass', 1200, 4200, 1.6, 0.25);
            for (const d of [0.1, 0.3, 0.42, 0.7, 0.95, 1.2])
                hiss('highpass', 4200, 6500, 0.04, 0.4, d);
        },
    },
    tunes: {
        tape: {
            half: 0.3,
            note(step, at) {
                if (step % 8 === 0)
                    pluck(HUM[(step >> 3) % 4], at, 2.3, 0.13, 'sine');
                const high = BELL[step % BELL.length];
                if (high) pluck(high, at, 1.1, 0.06, 'sine');
            },
        },
        sneak: {
            half: 0.24,
            note(step, at) {
                const low = TOES[step % TOES.length];
                if (low) pluck(low, at, 0.12, 0.16, 'triangle');
                if (step % 16 === 12) pluck(587, at, 0.3, 0.035, 'sine');
            },
        },
    },
});
