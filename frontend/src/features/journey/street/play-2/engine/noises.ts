/** Noises of the power cut and of the old radio. */
import type { MoreSound } from '../../engine/noise';

export const sound: MoreSound = ({ tone, hiss }) => {
    /** How loud the noise is between two voices, for 0.3 seconds. */
    const crackle = (volume: number) => () => {
        hiss('bandpass', 2100 + Math.random() * 900, 1700, 0.34, volume);
        if (Math.random() < 0.3)
            hiss('highpass', 4200, 2600, 0.03, volume * 1.3, 0.1);
    };
    /** The nearer to the voice, the lower it whistles. */
    const whistle = (high: number) => () =>
        tone(high * (0.97 + Math.random() * 0.06), high, 0, 0.2, 0.025);
    return {
        noises: {
            thunder: () => {
                hiss('highpass', 5200, 900, 0.16, 0.5);
                hiss('lowpass', 420, 60, 2.4, 1, 0.25);
                hiss('lowpass', 200, 50, 1.8, 0.8, 0.9);
                tone(70, 32, 0.25, 1.5, 0.5);
            },
            powerDown: () => {
                tone(320, 38, 0, 1.1, 0.16, 'sawtooth');
                tone(110, 40, 0.05, 0.4, 0.5);
            },
            powerUp: () => {
                tone(60, 240, 0, 0.5, 0.08, 'sawtooth');
                for (const d of [0.1, 0.26, 0.45])
                    tone(1500, 1500, d, 0.05, 0.06);
            },
            flood: () => {
                hiss('lowpass', 2600, 500, 0.7, 1);
                hiss('bandpass', 1800, 600, 0.5, 0.7, 0.08);
                for (const d of [0.4, 0.55, 0.74, 1])
                    tone(700 + d * 400, 1500, d, 0.06, 0.06);
            },
            drip: () => {
                tone(900, 1700, 0, 0.07, 0.16);
                tone(1700, 1500, 0.07, 0.16, 0.05);
            },
            dripFar: () => tone(900, 1600, 0, 0.07, 0.05),
            dial: () => {
                tone(140, 90, 0, 0.05, 0.3, 'triangle');
                tone(300, 1900, 0.08, 0.5, 0.05);
                hiss('bandpass', 900, 2600, 0.5, 0.35, 0.05);
            },
            rewind: () => {
                for (let i = 0; i < 9; i++)
                    tone(
                        700 + ((i * 523) % 900),
                        1500 + ((i * 311) % 700),
                        i * 0.07,
                        0.06,
                        0.05,
                        'triangle',
                    );
                hiss('bandpass', 1200, 3200, 0.65, 0.12);
            },
            noise1: crackle(0.05),
            noise2: crackle(0.16),
            noise3: crackle(0.34),
            whistle1: whistle(520),
            whistle2: whistle(900),
            whistle3: whistle(1500),
        },
    };
};
