import { MOODS } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import { round, solid } from '../../../../street/data/parts';
import type { Point } from '../../../../street/chapter';
import type { Spot } from '../../../../street/logic/spot';
import { bakeryRoom } from '../../place/bakery';
import { AT, NORTH, shut, town } from '../../place/town';
import type { AskId } from './talk';

export const START = { x: 21.4, z: 4.2, face: Math.PI, yaw: 0 };
export const HAND: Point = { x: AT.clock.x, z: AT.clock.z + 1.2, y: 2.1 };

/** This afternoon. */
export const TODAY = {
    thu: { x: 18.6, z: 2.4, face: 0.5 },
    khang: { x: 15.6, z: -0.6, face: 0.4 },
    ngan: { x: 25.6, z: 2.2, face: -0.3 },
    ba: { x: 25.4, z: -5.4, face: 0.1 },
} as const;
/** At the big clock, once you have asked all of them, and in the end. */
export const CLOCK_SIDE = {
    khang: { x: 20.1, z: 1.9, face: 0.5 },
    thu: { x: 22.9, z: 1.9, face: -0.4 },
    bu: { x: 21.4, z: 3, face: Math.PI },
} as const;

/** Where each of them is tomorrow, and a spot next to it for you. */
export const PLACES: Record<
    AskId,
    { who: Spot & { face: number }; you: Point }
> = {
    khang: {
        who: { x: 41.9, z: NORTH + 0.75, face: 0.5 },
        you: { x: 41, z: NORTH + 1.6, y: 2.2 },
    },
    ngan: {
        who: {
            x: AT.coffeeStall.x + 1.7,
            z: AT.coffeeStall.z + 0.3,
            face: 0.3,
        },
        you: { x: AT.coffeeStall.x + 1.2, z: AT.coffeeStall.z + 1.4, y: 1.9 },
    },
    ba: {
        who: { x: AT.backDoor.x - 0.4, z: AT.backDoor.z - 2.1, face: 1.9 },
        you: { x: AT.backDoor.x + 0.8, z: AT.backDoor.z - 2.4, y: 1.9 },
    },
};
/** Two more stalls where she could sit. */
export const STALLS: readonly Point[] = [
    { x: 6.2, z: -13.9, y: 1.9 },
    { x: 18, z: -13.7, y: 1.9 },
];
export const DOOR: Point = { x: AT.bakeryDoor.x, z: NORTH + 1, y: 1.9 };
/** Where you get on the bus, where Thu waits for it, and where it stops. */
export const STOP: Point = { x: 36.4, z: 5.7, y: 1.9 };
export const WAITS = { x: 34.7, z: 5.3, face: 0.4 };
export const BUS = { z: 7.5, x: 36.4, from: 64, to: -14 };

/** The mouths of the market street and of the small street, while the bikes ride. */
export const MOUTHS: readonly Box[] = [
    [12, 15.8, NORTH - 0.9, NORTH + 0.4, 1.6],
    [20.4, 22.9, NORTH - 0.9, NORTH + 0.4, 1.6],
];
/** Round and round: up the market street, and down the small one. */
export const RING: readonly Spot[] = [
    { x: 14, z: -6 },
    { x: 14, z: -15.9 },
    { x: 15.2, z: -17 },
    { x: 20.5, z: -17 },
    { x: 21.7, z: -15.8 },
    { x: 21.7, z: -6 },
    { x: 20.4, z: -5 },
    { x: 15.2, z: -5 },
    { x: 14, z: -6 },
];
export const TRUCK = { x: 27.9, z: NORTH + 1.9 };
export const TRUCK_BOX: Box = [25.6, 30.3, NORTH + 0.9, NORTH + 2.9, 2];

/** Somebody whispers in there. */
export const PIPES: readonly Spot[] = [
    { x: 49.9, z: -14 },
    { x: 24.8, z: -20.4 },
];
/** Scribble, with the news in its arms, and where it runs to. */
export const THIEF = { x: 54, z: 3.4 };

export const map = town({
    at: START,
    open: true,
    add: [
        ...bakeryRoom,
        ...PIPES.map(({ x, z }) => round(x, z, 0.25)),
        solid(
            AT.board.x - 0.2,
            AT.board.x + 0.2,
            AT.board.z - 0.15,
            AT.board.z + 0.15,
            1.8,
        ),
        solid(...shut.school),
        solid(...shut.hill),
    ],
    mood: MOODS.noon,
    intro: {
        from: { x: 30, y: 17, z: 21 },
        at: { x: 22, y: 0, z: -5 },
        face: Math.PI,
    },
    time: [16, 0],
});
