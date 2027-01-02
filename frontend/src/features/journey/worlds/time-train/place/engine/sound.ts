/** Everything a train makes, and a clock that does not want to go on. */
import type { MoreSound } from '../../../../street/engine/noise';

const RAILS = [98, 0, 98, 0, 131, 0, 98, 0, 87, 0, 87, 0, 117, 0, 87, 0];
const RIDE = [
    523, 0, 659, 0, 784, 659, 0, 523, 587, 0, 698, 0, 880, 698, 0, 587, 494, 0,
    587, 0, 784, 587, 0, 494, 523, 0, 659, 0, 523, 0, 0, 0,
];
const DARKNESS = [82, 0, 0, 0, 87, 0, 0, 0, 78, 0, 0, 0, 87, 0, 0, 0];

export const sound: MoreSound = ({ tone, hiss, pluck }) => ({
    noises: {
        whistle: () => {
            for (const f of [622, 740, 932]) {
                tone(f * 0.96, f, 0, 0.35, 0.09, 'triangle');
                tone(f, f * 0.98, 0.42, 1.1, 0.1, 'triangle');
            }
            hiss('bandpass', 2400, 1800, 1.5, 0.12);
        },
        brake: () => {
            tone(1900, 900, 0, 1.3, 0.07, 'sawtooth');
            hiss('bandpass', 3800, 900, 1.5, 0.5);
            tone(120, 40, 0.2, 0.6, 0.7);
        },
        back: () => {
            for (let i = 0; i < 16; i++)
                tone(
                    1400 - i * 60,
                    300 + i * 90,
                    i * 0.17,
                    0.14,
                    0.07,
                    'triangle',
                );
            hiss('bandpass', 300, 4200, 2.6, 0.3);
        },
        tunnel: () => {
            hiss('lowpass', 1400, 160, 2.2, 0.7);
            tone(110, 55, 0, 1.4, 0.35);
        },
        cluck: () => {
            tone(1700, 900, 0, 0.05, 0.3, 'square');
            tone(900, 500, 0.07, 0.07, 0.3, 'triangle');
        },
        slip: () => {
            tone(700, 1700, 0, 0.22, 0.12, 'triangle');
            tone(190, 60, 0.3, 0.25, 0.7);
            for (const d of [0.32, 0.47, 0.6])
                tone(880, 640, d, 0.28, 0.12, 'square');
            hiss('bandpass', 2200, 500, 0.6, 0.6, 0.34);
        },
        tip: () => {
            tone(260, 120, 0, 0.1, 0.5, 'triangle');
            tone(200, 90, 0.16, 0.14, 0.5, 'triangle');
            hiss('lowpass', 900, 300, 0.3, 0.4, 0.1);
        },
        tread1: () => hiss('lowpass', 420, 180, 0.09, 0.28),
        tread2: () => {
            hiss('lowpass', 520, 180, 0.1, 0.55);
            tone(95, 60, 0, 0.09, 0.2);
        },
        tread3: () => {
            hiss('lowpass', 700, 200, 0.12, 0.95);
            tone(105, 55, 0, 0.12, 0.5);
        },
        flash: () => {
            hiss('highpass', 3000, 6500, 0.06, 0.8);
            hiss('highpass', 5200, 2400, 0.08, 0.6, 0.08);
            tone(2100, 3600, 0.14, 0.7, 0.04);
        },
        empty: () => tone(240, 190, 0, 0.16, 0.25, 'square'),
        bump: () => {
            tone(140, 60, 0, 0.16, 0.7);
            tone(900, 500, 0.12, 0.12, 0.12, 'square');
        },
        coin: () => {
            tone(1319, 1319, 0, 0.1, 0.12, 'triangle');
            tone(1760, 1760, 0.09, 0.5, 0.12, 'triangle');
        },
        page: () => hiss('bandpass', 1800, 3600, 0.16, 0.3),
        punch: () => {
            tone(520, 180, 0, 0.05, 0.4, 'square');
            tone(1568, 1568, 0.09, 0.3, 0.1, 'triangle');
        },
        flip: () => {
            tone(180, 420, 0, 0.5, 0.2, 'sawtooth');
            hiss('bandpass', 5200, 2600, 1.4, 0.4, 0.3);
            for (const f of [147, 156, 220])
                tone(f, f * 0.94, 0.5, 1.8, 0.14, 'sawtooth');
        },
        sand: () => hiss('highpass', 4200, 5200, 0.5, 0.16),
        cheer: () => {
            hiss('bandpass', 900, 1700, 1.2, 0.5);
            for (const f of [392, 494, 587, 784])
                tone(f * 0.95, f, 0, 1, 0.1, 'sawtooth');
        },
        tada: () => {
            for (const [i, f] of [392, 523, 659, 784].entries())
                tone(f, f, i * 0.09, 0.3, 0.13, 'triangle');
            for (const f of [523, 659, 784, 1047])
                tone(f, f, 0.4, 1.3, 0.1, 'triangle');
        },
        wind: () => hiss('bandpass', 500, 1300, 1.1, 0.5),
        bell: () => {
            for (const [f, l] of [
                [880, 1.6],
                [1327, 1.1],
                [2210, 0.6],
            ])
                tone(f, f * 0.995, 0, l, 0.16, 'sine');
        },
        steam: () => hiss('highpass', 1800, 3200, 0.9, 0.3),
        window: () => {
            hiss('lowpass', 900, 300, 0.2, 0.5);
            tone(160, 70, 0.16, 0.14, 0.5);
        },
        thud: () => {
            tone(120, 42, 0, 0.2, 0.8);
            hiss('lowpass', 900, 200, 0.16, 0.5);
        },
        waves: () => {
            hiss('lowpass', 300, 1400, 1.8, 0.35);
            hiss('lowpass', 1400, 260, 2.2, 0.35, 1.7);
        },
    },
    tunes: {
        ride: {
            half: 0.21,
            note(step, at) {
                const low = RAILS[step % RAILS.length];
                if (low) pluck(low, at, 0.16, 0.16, 'triangle');
                if (step % 4 === 2) pluck(196, at, 0.05, 0.04, 'square');
                const high = RIDE[step % RIDE.length];
                if (high && step >= 16 && step % 64 < 48)
                    pluck(high, at, 0.32, 0.05, 'triangle');
            },
        },
        dark: {
            half: 0.3,
            note(step, at) {
                const low = DARKNESS[step % DARKNESS.length];
                if (low) pluck(low, at, 1.1, 0.26, 'sine');
                if (step % 2 === 0) pluck(1400, at, 0.03, 0.035, 'square');
                if (step % 16 === 10) pluck(311, at, 1.2, 0.03, 'sine');
            },
        },
        sly: {
            half: 0.25,
            note(step, at) {
                const low = [
                    110, 0, 0, 131, 0, 0, 123, 0, 110, 0, 0, 98, 0, 104, 0, 0,
                ][step % 16];
                if (low) pluck(low, at, 0.16, 0.2, 'triangle');
                if (step % 32 === 20) pluck(622, at, 0.5, 0.03, 'sine');
                if (step % 32 === 24) pluck(587, at, 0.7, 0.03, 'sine');
            },
        },
        last: {
            half: 0.155,
            note(step, at) {
                pluck(
                    [73, 73, 147, 73, 87, 73, 147, 139][step % 8],
                    at,
                    0.13,
                    0.28,
                    'sawtooth',
                );
                if (step % 2 === 0)
                    pluck(step % 4 ? 1500 : 1900, at, 0.03, 0.06, 'square');
                const high = [587, 0, 698, 622, 587, 0, 554, 440][
                    (step >> 1) % 8
                ];
                if (high && step % 2 === 0 && step >= 16)
                    pluck(high, at, 0.24, 0.05, 'square');
            },
        },
        sea: {
            half: 0.34,
            note(step, at) {
                const high = [
                    659, 0, 784, 0, 988, 0, 784, 880, 0, 784, 659, 0, 587, 0, 0,
                    0,
                ][step % 16];
                if (high) pluck(high, at, 1, 0.09, 'sine');
                if (step % 8 === 0)
                    for (const k of [1, 1.5, 2])
                        pluck(
                            [131, 175, 147, 196][(step >> 3) % 4] * k,
                            at,
                            2.3,
                            0.07,
                            'sine',
                        );
            },
        },
    },
});
