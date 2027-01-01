/** The short film before a chapter: pictures that move, and what is said. */
import type { BuMood, Line } from '../../data/types';

type Point = readonly [x: number, y: number];
export type Shot = {
    /** The name of a picture in `public/journey`. */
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
    /** One of the noises of the street, or `ring`. `music` starts the tune, `quiet` stops it dead. */
    noises: readonly {
        at: number;
        name: string;
    }[];
    /** The name of the chapter comes up. */
    title?: number;
};
