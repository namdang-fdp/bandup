/** The short film before a chapter: pictures that move, and what is said. Another chapter brings another list. */
import { FRAMES } from '../../../data/story';
import type { BuMood, Line } from '../../../data/types';

type Point = readonly [x: number, y: number];
export type Shot = {
    picture: string;
    seconds: number;
    /** Where the camera is at first and at the end: the middle of the picture, and how near. */
    move: readonly [
        from: readonly [x: number, y: number, near: number],
        to: readonly [x: number, y: number, near: number],
    ];
    /** What stands in front, cut out along its edge in percent. It comes nearer faster than the rest. */
    front: readonly { edge: readonly Point[]; from: Point }[];
    /** Lamps that flicker, in percent, and how wide they shine. */
    lamps: readonly (readonly [x: number, y: number, r: number])[];
    /** Dark until so many seconds have passed. */
    dark?: readonly {
        box: readonly [x: number, y: number, w: number, h: number];
        until: number;
    }[];
    /** Feet and height as parts of the picture. */
    bu: { x: number; y: number; height: number };
    lines: readonly { at: number; line: Line; bu?: BuMood }[];
    /** How hard it rains at the end, from 0 to 1. */
    rain: number;
    /** `quiet` stops the music dead. */
    noises: readonly {
        at: number;
        name: 'ring' | 'door' | 'drop' | 'music' | 'quiet';
    }[];
    /** The name of the chapter comes up. */
    title?: number;
};

const [room, doorstep, footprint, windows] = FRAMES.map(({ lines }) => lines);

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
        seconds: 7,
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
        ],
    },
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
