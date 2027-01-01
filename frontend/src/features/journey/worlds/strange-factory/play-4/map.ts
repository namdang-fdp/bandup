/** The store with its high shelves, the hall with three belts, and the packing room where it ends. */
import { ConeGeometry } from 'three';
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/kit/draw';
import type { Group } from '../../../street/chapter';
import { boxes, drawn, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import {
    BRICKS,
    crates,
    gear,
    GOLD,
    hanging,
    hazard,
    IRON,
    night,
    pipes,
    placeOf,
    plates,
    pool,
    rack,
    TEAL,
    TIN,
    wallAcross,
    wallAlong,
} from '../place/parts';
import type { Lane, Side } from './data';
import { forks } from './data';

/* The store. You walk north, so left is left on the screen too. */

const WIDE = 16;
/** From one wall of shelves to the next. */
const DEEP = 11;
/** The room, and behind its shelves two ways of this length. */
const ROOM = 6.4;
const WAY = DEEP - ROOM;
const FIRST = 22;
export const roomZ = (i: number) => FIRST - i * DEEP;
export const shelvesZ = (i: number) => roomZ(i) - ROOM;
export const GAPS: Record<Side, number> = { left: 4, right: 12 };
const GAP = 2.6;
/** You are in a way once you are this far behind the shelves. */
export const wayOf = (i: number, side: Side): Area => {
    const z = shelvesZ(i);
    return side === 'left'
        ? [0, WIDE / 2, z - WAY, z - 1.1]
        : [WIDE / 2, WIDE, z - WAY, z - 1.1];
};
export const BEGIN = { x: 8, z: 20.4, face: Math.PI };
/** Behind the last shelves the chase begins. */
export const LAST_Z = roomZ(3) - 2;
/** In the way that goes nowhere: a robot that does just what the sheet says. */
export const sillyAt = (i: number) => {
    const wrong = forks[i].way === 'left' ? 'right' : 'left';
    return { x: GAPS[wrong], z: shelvesZ(i) - 3.1 };
};
const back = roomZ(3) - 5;

const shelves = (i: number): Placed[] => {
    const z = shelvesZ(i);
    return [
        [0.1, GAPS.left - GAP / 2],
        [GAPS.left + GAP / 2, GAPS.right - GAP / 2],
        [GAPS.right + GAP / 2, WIDE - 0.1],
    ].map(([x0, x1]) => rack([x0, x1, z - 0.4, z + 0.4], 2.3));
};
const behind = (i: number): Placed[] => {
    const z = shelvesZ(i);
    const end = z - WAY;
    const shut = forks[i].way === 'left' ? [8, WIDE - 0.1] : [0.1, 8];
    return [
        rack([7.6, 8.4, end, z - 0.4], 2.3),
        rack([shut[0], shut[1], end - 0.4, end + 0.4], 2.3),
    ];
};
/** An arch over each way, with an arrow on it. */
const arches = (i: number) =>
    drawn(({ inked, glow }) => {
        const z = shelvesZ(i);
        for (const x of Object.values(GAPS)) {
            inked.box(GAP, 0.3, 0.3, IRON, x, 2.35, z);
            glow.box(0.8, 0.5, 0.12, '#ffe48a', x, 2.6, z + 0.1);
            inked.add(new ConeGeometry(0.16, 0.26, 3), C.ink, {
                pos: [x, 2.86, z + 0.2],
                rot: [0, Math.PI / 6, 0],
            });
        }
    });

/* The hall. It stands still, and everything in it runs by. */

export const LANES: Record<Lane, number> = {
    0: 31.6,
    1: 34,
    2: 37,
    3: 40,
    4: 42.4,
};
export const RUN_Z = 3.6;
export const BELT_Y = 0.5;
export const TRACK = { z0: -34, z1: 12 };
const HALL: Area = [29, 45, TRACK.z0, TRACK.z1];

/* The packing room */

const PACK: Area = [60, 74, -7, 6];
export const CORNER = { x: 67, z: -4.2, face: 0 };
export const YOU = { x: 67, z: 1.6, face: Math.PI };
export const CROWD = {
    thoa: { x: 63.4, z: 1.9, face: 2.4 },
    vinh: { x: 62.1, z: 0.6, face: 2.2 },
    cuc: { x: 70.9, z: 2, face: -2.4 },
    bolt: { x: 72.2, z: 0.4, face: -2.2 },
} as const;

const always: readonly Placed[] = [
    night,
    ...plates([0, WIDE, back, FIRST + 0.2]),
    wallAlong(0, WIDE, back, { windows: [3, 13] }),
    wallAcross(0, back, FIRST + 0.2),
    wallAcross(WIDE, back, FIRST + 0.2),
    own([8, FIRST + 0.3], {
        draw({ inked }) {
            inked.box(WIDE, 0.5, 0.24, BRICKS, 0, 0, 0);
            inked.box(WIDE, 0.1, 0.34, TIN, 0, 0.5, 0);
        },
        boxes: [[-8, 8, -0.15, 0.15, 0.6]],
    }),
    hazard([0.2, 15.8, LAST_Z - 0.2, LAST_Z + 0.1]),
    drawn((world) => gear(world, 8, 2.1, back + 0.3, 0.9)),
    crates([1, 2.7, 17.6, 18.5], 1.3),
    boxes(14.4, 18.4, 5, 4),
    boxes(8, shelvesZ(0) + 1, 4, 9),
    boxes(8, shelvesZ(1) + 1, 5, 2),
    boxes(8, shelvesZ(2) + 1, 4, 6),
    ...[0, 1, 2].flatMap((i) => [
        arches(i),
        pool(GAPS.left, shelvesZ(i) + 1.4, 1.7),
        pool(GAPS.right, shelvesZ(i) + 1.4, 1.7),
    ]),
    // The hall with the belts: only what does not move
    ...plates(HALL, '#8a7aa6', '#8a7aa6'),
    drawn(
        ({ inked }) => {
            for (const lane of [1, 2, 3] as const)
                for (const side of [-1, 1])
                    inked.box(
                        0.14,
                        0.56,
                        TRACK.z1 - TRACK.z0,
                        TEAL,
                        LANES[lane] + side * 1.32,
                        0,
                        (TRACK.z0 + TRACK.z1) / 2,
                    );
        },
        [0, 0],
    ),
    {
        piece: 'floor',
        at: [37, (TRACK.z0 + TRACK.z1) / 2],
        options: {
            w: 8.6,
            d: TRACK.z1 - TRACK.z0,
            h: BELT_Y,
            color: '#4a4270',
        },
    },
    // The packing room
    ...plates(PACK, '#a08cb6', '#85719f'),
    wallAlong(60, 74, -7, { windows: [62.5, 71.5] }),
    wallAcross(60, -7, 6),
    wallAcross(74, -7, 6),
    own([67, 6.1], {
        draw({ inked }) {
            inked.box(14, 0.5, 0.24, BRICKS, 0, 0, 0);
            inked.box(14, 0.1, 0.34, TIN, 0, 0.5, 0);
        },
        boxes: [[-7, 7, -0.15, 0.15, 0.6]],
    }),
    pipes(60.3, 73.7, -6.7, 2.6),
    rack([61, 62.2, -6, -2.6], 2.1),
    rack([71.8, 73, -6, -2.6], 2.1),
    boxes(64.6, -6.1, 6, 1),
    boxes(69.6, -6.1, 6, 2),
    own([67, -6.3], {
        draw({ inked }) {
            inked.cyl(0.4, 0.4, 2, C.paper, 0, -0.1, 0, {
                rot: [0, 0, Math.PI / 2],
                sides: 22,
            });
            for (const side of [-1, 1])
                inked.box(0.16, 1.3, 0.5, GOLD, side * 1.15, 0, 0);
        },
        boxes: [[-1.3, 1.3, -0.4, 0.4, 1.2]],
    }),
    hanging(64, -4.6),
    hanging(70, -4.6),
    pool(67, -1, 3),
];

const groups: readonly Group[] = [
    { key: 'always', list: always },
    ...[0, 1, 2].flatMap((i) => [
        { key: `shelves ${i}`, list: shelves(i) },
        { key: `behind ${i}`, list: behind(i) },
    ]),
];

export const map = placeOf(groups, BEGIN, {
    middle: 2,
    intro: {
        from: { x: 8, y: 7.5, z: 30 },
        at: { x: 8, y: 0.6, z: 15 },
        face: Math.PI,
    },
});
