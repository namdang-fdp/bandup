/** The message comes, and the doorstep is empty. What lies there is for the end of the chapter. */
import { FRAMES } from '../../../data/story';
import type { Shot } from '../../data/film';

const [room, doorstep] = FRAMES.map(({ lines }) => lines);

export const film: readonly Shot[] = [
    {
        picture: 'room',
        seconds: 9,
        move: [
            [44, 52, 1.16],
            [50, 50, 1.02],
        ],
        front: [
            {
                from: [0, 100],
                edge: [
                    [0, 52],
                    [3, 48],
                    [11, 48],
                    [12.5, 62],
                    [17, 66],
                    [23, 72],
                    [23, 88],
                    [14, 100],
                    [0, 100],
                ],
            },
        ],
        lamps: [
            [57, 10, 16],
            [38, 35, 14],
            [13, 78, 10],
        ],
        bu: { x: 0.52, y: 0.82, height: 0.36 },
        lines: [
            { at: 0.9, line: room[0], bu: 'surprise' },
            { at: 4.6, line: room[1], bu: 'celebrate' },
        ],
        rain: 0,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.5, name: 'ring' },
        ],
    },
    {
        picture: 'doorstep',
        seconds: 9.5,
        move: [
            [50, 46, 1.02],
            [50, 60, 1.2],
        ],
        front: [
            {
                from: [0, 0],
                edge: [
                    [0, 0],
                    [26, 0],
                    [27, 10],
                    [22, 20],
                    [14, 22],
                    [10, 20],
                    [6, 32],
                    [0, 34],
                ],
            },
            {
                from: [0, 100],
                edge: [
                    [3, 60],
                    [8, 50],
                    [14, 52],
                    [20, 58],
                    [25, 62],
                    [26, 72],
                    [24, 80],
                    [8, 83],
                    [5, 72],
                ],
            },
            {
                from: [100, 100],
                edge: [
                    [77, 70],
                    [82, 48],
                    [88, 38],
                    [96, 46],
                    [95, 60],
                    [93, 80],
                    [86, 83],
                    [78, 76],
                ],
            },
        ],
        lamps: [
            [74.5, 28, 16],
            [49.5, 27, 16],
        ],
        bu: { x: 0.5, y: 0.83, height: 0.34 },
        lines: [{ at: 3.2, line: doorstep[0], bu: 'confused' }],
        rain: 1,
        noises: [
            { at: 0.2, name: 'door' },
            { at: 3.2, name: 'quiet' },
            { at: 6.3, name: 'thunder' },
        ],
        title: 6.4,
    },
];
