/** What the whole island sounds like: a drum far away, a whistle, sheep, horns and a few tunes. */
import type { MoreSound } from '../../../street/engine/noise';

const MORNING = [
    523, 0, 659, 0, 784, 0, 659, 0, 587, 0, 698, 0, 587, 0, 0, 0, 523, 0, 659,
    0, 784, 0, 880, 0, 784, 0, 659, 0, 523, 0, 0, 0,
];
const LOW = [131, 196, 175, 196, 131, 196, 147, 196];
const RACE = [
    659, 659, 0, 659, 0, 523, 659, 0, 784, 0, 0, 0, 392, 0, 0, 0, 523, 0, 0,
    392, 0, 0, 330, 0, 440, 0, 494, 466, 440, 0, 0, 0,
];
const TIP = [220, 0, 0, 262, 0, 0, 247, 0, 220, 0, 0, 196, 0, 208, 0, 0];

export const sound: MoreSound = ({ tone, hiss, pluck }) => {
    const thump = (delay: number, volume = 0.5) => {
        tone(120, 52, delay, 0.16, volume);
        hiss('lowpass', 700, 200, 0.07, volume * 0.5, delay);
    };
    return {
        noises: {
            whistle: () => {
                for (const d of [0, 0.2]) {
                    tone(2350, 2250, d, 0.16, 0.13, 'square');
                    tone(2480, 2380, d, 0.16, 0.08, 'sine');
                    hiss('bandpass', 2800, 2500, 0.15, 0.25, d);
                }
            },
            baa: () => {
                for (let i = 0; i < 7; i++)
                    tone(
                        430 - i * 9,
                        390 - i * 9,
                        i * 0.07,
                        0.075,
                        0.09,
                        'sawtooth',
                    );
            },
            /** Under a voice: soft, and only now and then. */
            drumroll: () => {
                for (const d of [0, 0.5, 0.75, 1.5, 2, 2.25, 3]) thump(d, 0.22);
                hiss('bandpass', 1800, 1500, 0.2, 0.08);
            },
            /** So loud that nobody understands a word. */
            storm: () => {
                for (let d = 0; d < 1.5; d += 0.16) thump(d, 0.75);
                for (const d of [0.1, 0.74, 1.38])
                    hiss('highpass', 5000, 3000, 0.4, 0.4, d);
            },
            thump: () => thump(0),
            crackle: () => {
                for (const d of [0, 0.09, 0.15])
                    hiss('bandpass', 2600, 1800, 0.05, 0.25, d);
            },
            bell: () => {
                for (const [f, v] of [
                    [880, 0.2],
                    [1760, 0.09],
                    [2640, 0.04],
                ])
                    tone(f, f * 0.995, 0, 1.6, v);
            },
            horn: () => {
                for (const f of [147, 185, 220])
                    tone(f, f * 0.94, 0, 1.3, 0.16, 'sawtooth');
                hiss('bandpass', 500, 1400, 1.2, 0.5);
            },
            /** It draws in its breath before it blows. */
            breath: () => {
                hiss('bandpass', 400, 2200, 0.9, 0.35);
                tone(90, 180, 0, 0.9, 0.12, 'triangle');
            },
            bridge: () => {
                for (let i = 0; i < 9; i++)
                    tone(130 + i * 6, 90, i * 0.13, 0.08, 0.16, 'square');
                hiss('lowpass', 500, 300, 1.2, 0.3);
            },
            hop: () => tone(300, 620, 0, 0.12, 0.16, 'triangle'),
            squeak: () => {
                tone(310, 520, 0, 0.22, 0.09, 'sawtooth');
                tone(520, 380, 0.2, 0.2, 0.06, 'sawtooth');
            },
            snore: () => {
                hiss('lowpass', 260, 480, 0.9, 0.3);
                tone(1900, 2050, 1, 0.3, 0.02, 'sine');
            },
            clang: () => {
                for (const f of [523, 830, 1310, 1970])
                    tone(f, f * 0.99, 0, 0.5, 0.07, 'triangle');
                hiss('bandpass', 3000, 1500, 0.15, 0.4);
            },
            clack: () => {
                tone(900, 500, 0, 0.05, 0.3, 'square');
                hiss('bandpass', 2000, 1200, 0.05, 0.4);
            },
            water: () => {
                hiss('bandpass', 2200, 700, 0.35, 0.45);
                for (const d of [0.1, 0.2, 0.28])
                    tone(700, 1400, d, 0.06, 0.05);
            },
            gulp: () => {
                for (const d of [0, 0.2, 0.4]) tone(260, 420, d, 0.11, 0.2);
            },
            // On an old tape, louder the further away the knob is
            ...Object.fromEntries(
                [1, 2, 3].flatMap((loud) => [
                    [`tapeDrum${loud}`, () => thump(0, loud * 0.2)],
                    [
                        `tapeHorn${loud}`,
                        () => tone(185, 170, 0, 0.4, loud * 0.05, 'sawtooth'),
                    ],
                    [
                        `tapeWind${loud}`,
                        () => hiss('bandpass', 700, 1300, 0.5, loud * 0.13),
                    ],
                ]),
            ),
            /** The first drops on the deck. */
            drizzle: () => {
                hiss('lowpass', 1600, 1200, 1.9, 0.12);
                for (let i = 0; i < 9; i++)
                    tone(900 + i * 60, 1300, 0.2 + i * 0.21, 0.05, 0.03);
            },
            cheer: () => {
                hiss('bandpass', 900, 1500, 1.5, 0.4);
                for (const [i, f] of [523, 659, 784, 1047].entries())
                    tone(f, f, i * 0.12, 0.35, 0.12, 'triangle');
            },
        },
        tunes: {
            morning: {
                half: 0.21,
                note(step, at) {
                    const high = MORNING[step % MORNING.length];
                    if (high) pluck(high, at, 0.34, 0.055, 'triangle');
                    if (step % 4 === 0)
                        pluck(
                            LOW[(step >> 2) % LOW.length],
                            at,
                            0.5,
                            0.12,
                            'sine',
                        );
                },
            },
            tiptoe: {
                half: 0.24,
                note(step, at) {
                    const note = TIP[step % TIP.length];
                    if (note) pluck(note, at, 0.14, 0.1, 'triangle');
                },
            },
            race: {
                half: 0.14,
                note(step, at) {
                    const high = RACE[step % RACE.length];
                    if (high) pluck(high, at, 0.12, 0.05, 'square');
                    if (step % 2 === 0)
                        pluck(
                            [131, 131, 98, 110][(step >> 3) % 4] *
                                (step % 4 ? 2 : 1),
                            at,
                            0.12,
                            0.2,
                            'triangle',
                        );
                },
            },
            /** The big machine on the tower. */
            orchestra: {
                half: 0.17,
                note(step, at) {
                    const low = [73, 73, 110, 73, 87, 73, 98, 92][
                        (step >> 2) % 8
                    ];
                    if (step % 2 === 0)
                        pluck(
                            low * (step % 4 ? 2 : 1),
                            at,
                            0.18,
                            0.26,
                            'sawtooth',
                        );
                    if (step % 4 === 2)
                        hiss('highpass', 5000, 3000, 0.08, 0.1, 0);
                    const high = [587, 0, 698, 587, 880, 0, 784, 698][step % 8];
                    if (step % 32 >= 16 && high)
                        pluck(high, at, 0.15, 0.06, 'square');
                },
            },
        },
    };
};
