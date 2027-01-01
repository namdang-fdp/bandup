/** What chapter 3 puts on the street: dry ways, people to talk to, and the way of the chase. */
import type { Box } from '@/features/town/engine/walk';
import { C } from '@/features/town/kit/draw';
import { awning, drawn, own, round, scooter } from '../../data/parts';
import {
    crates as shared,
    onStreet,
    roofs as sharedRoofs,
    shut as doors,
    spots,
    toys as things,
} from '../../data/street';
import type { Rest } from '../../engine/person';
import { within, type Area, type Spot } from '../../logic/spot';
import type { TracedId } from './mission';

const FRONT = -2.5;
/** How far an awning keeps the pavement dry. */
const DRY = -0.95;

/** New tonight: a dry way with holes in it, from Lan to Mr. Tu. */
const AWNINGS = [
    [12.8, 16.8, C.leaf],
    [19.5, 22.9, C.teal],
    [32.8, 36.2, C.sun],
    [37, 40.1, C.clay],
    [41.1, 44.3, C.teal],
    [46, 49.4, C.blue],
    [56.3, 60, C.leaf],
] as const;
/** Nothing washes your words away in here. */
export const roofs: readonly Area[] = [
    ...sharedRoofs,
    // The two that hang there every evening
    [3.7, 7.5, FRONT, DRY],
    [7.7, 11.1, FRONT, DRY],
    ...AWNINGS.map(([x0, x1]): Area => [x0, x1, FRONT, DRY]),
    // In front of the noodles, and under the edge of the roof of the booth
    [25.3, 30.7, FRONT, -0.7],
    [60, 62, FRONT, -0.5],
];
export const isDry = (spot: Spot) => roofs.some((area) => within(area, spot));

/** On the dry way, so that it takes longer: jump over them, or step into the rain. */
const mine: readonly Box[] = [
    [14.9, 15.3, FRONT, DRY, 0.32],
    [35, 35.4, FRONT, DRY, 0.32],
    [42.9, 43.3, FRONT, DRY, 0.32],
    [57.4, 57.8, FRONT, DRY, 0.32],
];
export const crates = [...mine, ...shared];

/** The wind takes it from a roof and throws it in your way, while you carry the second message. */
export const SIGN: Box = [48.1, 49.5, FRONT, -0.6, 1.25];
/** It comes down when you are this near, from the east. */
export const FALLS: Area = [49.9, 54, FRONT, 2.6];

/** Who stands where, and where you stand to talk to them. */
export const people = {
    hoa: { x: 38.5, z: -2.12, face: 0 },
    tu: { x: 61.2, z: -1.72, face: 0 },
    lan: { x: 9.4, z: -2.1, face: 0.1 },
    auntie: { x: 5.6, z: -1.95, face: 0.2 },
    vendor: { x: 27.87, z: -2.1, face: 0.1 },
    uncle: { x: 43.35, z: 0.5, face: 0.5 },
    florist: { x: 14.4, z: -2.05, face: 0.1 },
    blue: { x: 32.75, z: 0.5, face: 0.5 },
} as const;
export type Somebody = keyof typeof people;
/** Where Bu stands while they talk. */
export const beside = ({ x, z }: Spot): Spot => ({ x: x - 0.9, z: z + 0.98 });
/** Who knows the word, and who only looks like it. */
export const tellers: Record<
    Exclude<TracedId, 'doubt'>,
    { who: Somebody; wrong?: 'florist' | 'blue' }
> = {
    rumour: { who: 'auntie' },
    claim: { who: 'vendor', wrong: 'florist' },
    deny: { who: 'uncle', wrong: 'blue' },
};
/** On the pole of the lantern next to Lan. */
export const POSTER = { x: 9.3, z: 2.1, y: 1.1 };

/* The chase: up the way back, over the plaza, and along the lane behind the houses */

/** Where they put up the last one, when you see them. */
export const SEEN = { x: 56.7, z: -1.6, face: Math.PI };
export const rests: readonly Rest[] = [
    {
        way: [
            { x: 55.2, z: -0.9 },
            { x: 54.2, z: -4 },
            { x: 54.2, z: -15.6 },
        ],
        near: 6.5,
    },
    {
        way: [
            { x: 54.2, z: -20.8 },
            { x: 51.2, z: -20.9 },
            { x: 48.2, z: -18.2 },
            { x: 48.2, z: -12.9 },
        ],
        near: 7,
    },
    {
        way: [
            { x: 48.2, z: -8.1 },
            { x: 41.5, z: -8 },
            { x: 38.2, z: -8 },
        ],
        near: 6.5,
    },
    {
        way: [
            { x: 29.3, z: -8 },
            { x: 29.3, z: -13 },
        ],
        near: 0,
    },
];
/** You are in this part of the chase from here on. */
export const parts: readonly Area[] = [
    [-5, 62, -14, 2.7],
    [46, 55.8, -23, -17.6],
    [26, 50.5, -9.6, -6.6],
    [26, 38.4, -15, -6.6],
];
/** Where papers hang: two of their own, and two for those that come back. */
export const slots: readonly (readonly (Spot & {
    /** Its words hang higher, so they do not cover those next to it. */
    high?: boolean;
})[])[] = [
    [
        { x: 55.5, z: -4.3 },
        { x: 53.4, z: -12 },
    ],
    [
        { x: 52.3, z: -22.75 },
        { x: 49.8, z: -22.75, high: true },
        { x: 47.2, z: -17.6 },
        { x: 49.2, z: -12.6 },
    ],
    [
        { x: 44.3, z: -9.35, high: true },
        { x: 41.2, z: -9.35, high: true },
        { x: 46.6, z: -9.35 },
        { x: 42.8, z: -9.35 },
    ],
    [
        { x: 36.6, z: -9.35 },
        { x: 32.6, z: -9.35 },
    ],
];
/** Those that hang on no wall have a board of their own. */
const boards = slots
    .slice(0, 2)
    .flat()
    .filter(({ z }) => z > -22);
/** Behind houses that would hide you: here you look from higher up. */
export const BEHIND: readonly Area[] = [
    [53, 55.9, -17, -3.4],
    [39.5, 51, -9.6, -6.6],
];
/** There is no way on from here. */
export const DEAD_END: Area = [28, 30.6, -15, -9.9];
export const CARD: Spot = { x: 29.3, z: -12.2 };

/** Where Bu wonders in the end: in front of the theatre, with nobody else in sight. */
export const WONDERS: Spot = { x: 61.3, z: 1.4 };
/** Where you go on after a reload. */
export const RESUME = {
    booth: { x: 59.6, z: -0.5 },
    hoa: { x: 38.5, z: -1.4 },
    lan: { x: 9.4, z: -1.35 },
    vendor: spots.stall,
    chase: [
        { x: 50.5, z: 0.4 },
        { x: 54.4, z: -18.6 },
        { x: 48.2, z: -9.2 },
        { x: 37.6, z: -7.8 },
    ],
    card: { x: 29.3, z: -10.6 },
} as const;

export const shut = { ...doors, sign: SIGN };

export const map = onStreet({
    at: { ...RESUME.booth, face: 0, yaw: 0 },
    without: ['prints', 'auntie', 'uncle'],
    time: [8, 40],
    add: [
        ...AWNINGS.map(([x0, x1, color]) => awning(x0, x1, FRONT, color)),
        scooter(44.8, 0.8, '#e0312f'),
        scooter(34.2, 0.8, C.blue),
        ...(['hoa', 'lan', 'auntie', 'uncle', 'florist', 'blue'] as const).map(
            (who) => round(people[who].x, people[who].z, 0.24),
        ),
        ...boards.map(({ x, z }) =>
            own([x, z - 0.06], {
                draw({ inked }) {
                    for (const side of [-1, 1])
                        inked.box(0.06, 1.35, 0.06, C.wood, side * 0.3, 0, 0);
                    inked.box(0.72, 0.62, 0.04, '#9a6b4a', 0, 0.72, 0);
                },
                boxes: [[-0.34, 0.34, -0.06, 0.06, 1.35]],
            }),
        ),
        // The paper on the pole has a board behind it
        drawn(
            ({ inked }) => inked.box(0.5, 0.62, 0.03, '#9a6b4a', 0, 0.8, 0),
            [POSTER.x, POSTER.z + 0.19],
        ),
        // The mat that Lan stands on
        drawn(
            ({ inked }) => inked.box(1, 0.03, 0.5, C.blush, 0, 0, 0),
            [people.lan.x, people.lan.z + 0.15],
        ),
    ],
    crates,
    roofs,
    toys: things.filter(({ id }) => id !== 'cat2'),
});
