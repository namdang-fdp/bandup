/** What only the first morning has on the square, and where everybody stands. */
import type { Area, Spot } from '../../../../street/logic/spot';
import { solid } from '../../../../street/data/parts';
import { outdoors } from '../../place/outdoors';
import { bed, bricks, lawn, umbrellaStand } from '../../place/parts';
import { GRASS, RED, STAND } from '../../place/spots';

export const START: Spot = { x: -4.4, z: 0.9 };
/** You begin a yard here, and come back here when you were caught. */
export const BEGINS: readonly Spot[] = [
    { x: 3.2, z: 0 },
    { x: 13, z: 0 },
    { x: 21.8, z: 1.8 },
    { x: 30, z: 0.6 },
    { x: 37.9, z: 0 },
];
/** East of this the yard is done. */
export const ENDS = [12.25, 21.2, 29.4, 37.3, 46.3] as const;
/** The arrow points here. */
export const EXITS: readonly Spot[] = [
    { x: 12.6, z: 0 },
    { x: 21.5, z: 1.6 },
    { x: 29.8, z: 0.6 },
    { x: 37.8, z: 0 },
    { x: 46.9, z: 0 },
];
/** Mr. Kien stands here while you are in a yard. */
export const POSTS: readonly Spot[] = [
    { x: 8.6, z: -3.2 },
    { x: 17.4, z: -3.4 },
    { x: 26.2, z: -2.7 },
    { x: 35.6, z: -2.6 },
    { x: 47.4, z: -2.4 },
];
export const KIEN: Spot = { x: 2.4, z: -1.5 };
export const KIEN_TOWER: Spot = { x: 52.2, z: -2.6 };
export const BAO: Spot = { x: 26.4, z: 2.4 };
export const HANH: Spot = { x: 0.8, z: 3 };
/** The corner that Hanh wants to cut. */
export const CORNER: Area = [1.5, 3.7, 1.9, 4.4];
/** Hanh goes before you here when it will not work. */
export const LEAD: readonly Spot[] = [
    { x: 4, z: 0 },
    { x: 12.4, z: 0 },
    { x: 13.3, z: 3.3 },
    { x: 20.9, z: 3.3 },
    { x: 23, z: 2 },
    { x: 30, z: 0.6 },
    { x: 38.6, z: 0 },
    { x: 47.4, z: 0.4 },
    { x: 50.4, z: -1 },
];
export const HOOK = {
    from: { x: 23, y: 9.5, z: 13 },
    at: { x: 20.4, y: 1.6, z: -0.6 },
};

export const map = outdoors({
    add: [
        ...bricks(RED),
        bed([4, 12, -2.5, -1.3], 2),
        bed([4, 12, 1.3, 2.9], 3),
        solid(4, 4.2, -4.7, -1.2, 0.7),
        solid(4, 4.2, 1.2, 4.8, 0.7),
        solid(11.8, 12, -4.7, -1.2, 0.7),
        solid(11.8, 12, 1.2, 4.8, 0.7),
        lawn([4.2, 11.8, 3.1, 4.6], 14, 7),
        lawn(GRASS, 46, 5),
        lawn(CORNER, 12, 9),
        umbrellaStand(STAND),
    ],
    at: { ...START, face: 1.5, yaw: 0 },
    bridge: false,
    intro: {
        from: { x: 27, y: 9, z: 15 },
        at: { x: 24, y: 2, z: -2 },
        face: 1.5,
    },
});
