/** The footprint at the door, then the three windows. Chapter 1 has what comes before. */
import { FRAMES } from '../../../data/story';
import type { Shot } from '../../data/film';

const [, , footprint, windows] = FRAMES.map(({ lines }) => lines);

export const film: readonly Shot[] = [
    {
        picture: 'footprint',
        seconds: 6.5,
        move: [
            [50, 50, 1.03],
            [54, 54, 1.24],
        ],
        front: [
            {
                from: [100, 100],
                edge: [
                    [73, 100],
                    [76, 90],
                    [84, 84],
                    [83, 74],
                    [90, 70],
                    [100, 66],
                    [100, 100],
                ],
            },
            {
                from: [30, 0],
                edge: [
                    [20, 0],
                    [52, 0],
                    [52, 12],
                    [47, 16],
                    [45, 28],
                    [33, 32],
                    [28, 26],
                    [22, 16],
                ],
            },
        ],
        lamps: [[80, 10, 24]],
        bu: { x: 0.16, y: 0.9, height: 0.42 },
        lines: [{ at: 1.6, line: footprint[0], bu: 'surprise' }],
        rain: 1,
        noises: [{ at: 0.3, name: 'drop' }],
    },
    {
        picture: 'silhouettes',
        seconds: 12,
        move: [
            [50, 58, 1.18],
            [50, 46, 1.03],
        ],
        front: [
            {
                from: [0, 50],
                edge: [
                    [0, 0],
                    [13, 0],
                    [33, 22],
                    [32, 28],
                    [26, 30],
                    [25, 88],
                    [0, 100],
                ],
            },
            {
                from: [100, 50],
                edge: [
                    [100, 0],
                    [88, 4],
                    [68, 28],
                    [72, 32],
                    [73, 70],
                    [76, 90],
                    [100, 100],
                ],
            },
        ],
        lamps: [[55, 28, 9]],
        dark: [
            { box: [10.6, 25, 11.4, 37], until: 0.8 },
            { box: [51, 54, 10.2, 15], until: 1.8 },
            { box: [82.2, 32.5, 11, 35], until: 2.8 },
        ],
        bu: { x: 0.4, y: 0.83, height: 0.32 },
        lines: [{ at: 3.4, line: windows[0], bu: 'think' }],
        rain: 0.8,
        noises: [
            { at: 0.8, name: 'drop' },
            { at: 1.8, name: 'drop' },
            { at: 2.8, name: 'drop' },
            { at: 3.4, name: 'music' },
        ],
        title: 8.8,
    },
];
