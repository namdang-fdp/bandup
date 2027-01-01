import type { MoreSound } from '../../engine/noise';

/** The phone and the storm. */
export const sound: MoreSound = ({ tone, hiss }) => ({
    noises: {
        beep: () => tone(1480, 1480, 0, 0.05, 0.09, 'square'),
        /** The signal is there. */
        online: () => {
            tone(880, 880, 0, 0.09, 0.14, 'triangle');
            tone(1319, 1319, 0.09, 0.2, 0.14, 'triangle');
        },
        /** And gone. */
        fizz: () => {
            hiss('highpass', 1800, 5200, 0.45, 0.3);
            tone(520, 140, 0, 0.35, 0.1, 'sawtooth');
        },
        low: () => tone(330, 300, 0, 0.09, 0.16, 'triangle'),
        message: () => {
            tone(1175, 1175, 0, 0.07, 0.08, 'triangle');
            tone(1568, 1568, 0.07, 0.14, 0.08, 'triangle');
        },
        sent: () => hiss('bandpass', 700, 2800, 0.2, 0.2),
        thunder: () => {
            hiss('highpass', 5200, 900, 0.16, 0.5);
            hiss('lowpass', 900, 60, 2.6, 0.9, 0.06);
            hiss('lowpass', 300, 45, 1.8, 0.7, 0.7);
            tone(70, 28, 0.05, 1.5, 0.7);
        },
        focus1: () => tone(620, 620, 0, 0.03, 0.07, 'square'),
        focus2: () => tone(930, 930, 0, 0.03, 0.08, 'square'),
        focus3: () => tone(1400, 1400, 0, 0.035, 0.09, 'square'),
        shutter: () => {
            hiss('highpass', 3000, 6000, 0.05, 0.7);
            hiss('highpass', 5000, 2400, 0.07, 0.6, 0.09);
            tone(1568, 1568, 0.2, 0.5, 0.08);
        },
    },
});
