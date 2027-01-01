/** The gate, the yard with everything that came back, and the hall with the long belt: 50 by 18 metres. */
import { ConeGeometry } from 'three';
import { C } from '@/features/town/kit/draw';
import { boxes, drawn, own, solid } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import type { Goods } from '../kit/things';
import {
    beltFrame,
    BRICKS,
    clock,
    crates,
    gear,
    hanging,
    hazard,
    IRON,
    kerb,
    kerbAcross,
    night,
    pipes,
    placeOf,
    plates,
    pool,
    TEAL,
    wallAcross,
    wallAlong,
} from '../place/parts';

export const STREET: Area = [-2, 17, 3, 8];
const YARD: Area = [-2, 16, -8, 3];
const HALL: Area = [16, 47, -8, 3];
export const BEGIN = { x: 7.5, z: 6.4, face: Math.PI };
/** All three doors are in the picture, under the sign. */
export const GATE = {
    from: { x: 7.5, y: 6.6, z: 17.2 },
    at: { x: 7.5, y: 2.6, z: 3 },
};
/** In the wall, from west to east. `w` is how wide they are. */
export const DOORS = {
    blue: { x: 2.4, w: 1.7 },
    big: { x: 7.5, w: 3 },
    small: { x: 12.4, w: 1 },
} as const;
export const DOOR_Z = 3;
/** The voice of Bolt comes out of it. */
export const SPEAKER = { x: 7.5, y: 4.3, z: 3.3 };
export const CUC = { x: 5.6, z: -2.6, face: 0.5 };
export const THOA = { x: 9.2, z: -3, face: 0.1 };
/** Where she stands while you check. */
export const WATCHES = { x: 30.6, z: 1.5, face: Math.PI };
export const BELT = { x0: 20, x1: 41, z: -2 };
export const MIDDLE = 30;
/** Lets a thing go by when there is no clock. */
export const BUTTON = { x: 32.4, z: -0.95 };
export const ARMS = [23.5, 28, 32.5, 37].map((x) => ({ x, z: -3.9 }));
/** In front of the belt, where the arm gets its paper. */
export const postOf = (i: number) => ({ x: ARMS[i].x, z: -1.05 });
/** What you have pulled out lies here. */
/** In the order of the arms that made them: bottle, sandals, chair, pot, umbrella. */
export const PILE: Partial<Record<Goods, Spot>> = {
    bottleBlue: { x: 24.9, z: 1.5 },
    sandals: { x: 29.4, z: 1.5 },
    potOnLid: { x: 33.9, z: 1.5 },
    chair: { x: 26.6, z: 1.9 },
    umbrella: { x: 38.6, z: 1.5 },
};
/** Behind it somebody passes. */
export const GLASS = { x0: 40.6, x1: 46, z: -8 };

const front = [
    ...[
        [-2, DOORS.blue.x - 0.85],
        [DOORS.blue.x + 0.85, DOORS.big.x - 1.5],
        [DOORS.big.x + 1.5, DOORS.small.x - 0.5],
        [DOORS.small.x + 0.5, 17],
    ].map(([x0, x1], i) =>
        wallAlong(x0, x1, DOOR_Z, { h: 3.4, windows: i === 3 ? [15] : [] }),
    ),
    // Over the doors, and the wheel with teeth
    drawn((world) => {
        const { inked, glow } = world;
        for (const { x, w } of Object.values(DOORS)) {
            const h = w > 2 ? 2.9 : 2.2;
            inked.box(w, 3.4 - h, 0.24, C.plaster, x, h, DOOR_Z);
            inked.box(w + 0.4, 0.16, 0.5, BRICKS, x, h, DOOR_Z + 0.1);
            for (const side of [-1, 1])
                inked.box(
                    0.18,
                    h,
                    0.34,
                    IRON,
                    x + side * (w / 2 + 0.05),
                    0,
                    DOOR_Z,
                );
        }
        gear(world, 7.5, 4.2, DOOR_Z + 0.1, 0.8);
        for (const x of [5.2, 9.8]) {
            inked.cyl(0.1, 0.14, 0.2, IRON, x, 3.5, DOOR_Z);
            glow.cyl(0.16, 0.18, 0.34, '#ff5a4a', x, 3.7, DOOR_Z, {
                sides: 12,
            });
        }
        // Loudspeaker
        inked.add(new ConeGeometry(0.28, 0.4, 14), TEAL, {
            pos: [10.9, 3.2, DOOR_Z + 0.3],
            rot: [-Math.PI / 2, 0, 0],
        });
    }),
];
/** The rest of the south wall. It goes down with the front when you are inside. */
const south = [wallAlong(17, 47, DOOR_Z, { h: 2.6 })];

const always = [
    night,
    ...plates(STREET, '#a394bd', '#87779f'),
    ...plates(YARD, '#a394bd', '#87779f'),
    ...plates(HALL),
    hazard([19, 42, -0.72, -0.5]),
    // The street ends here
    kerb(-2, 17, 8.1),
    kerbAcross(-2.1, 3, 8.2),
    kerbAcross(17.1, 3.1, 8.2),
    boxes(0.3, 7.4, 4, 3),
    boxes(15.3, 7.4, 3, 8),
    // North and sides
    wallAlong(-2, 16, -8, { windows: [1.5, 5, 8.5, 12] }),
    wallAlong(16, GLASS.x0, -8, { windows: [18, 21.3, 25.8, 30.2] }),
    clock(37.5, 2.05, -7.85, [9, 58]),
    own([(GLASS.x0 + 47) / 2, -8], {
        draw({ inked }) {
            // Low wall, and frames without anything in them: you see right through
            inked.box(6.4, 0.6, 0.24, BRICKS, 0, 0, 0);
            inked.box(6.4, 0.16, 0.3, IRON, 0, 2.9, 0);
            for (const x of [-3.1, -1, 1, 3.1])
                inked.box(0.1, 2.4, 0.12, IRON, x, 0.6, 0);
            inked.box(6.4, 0.06, 0.08, IRON, 0, 1.9, 0);
        },
        boxes: [[-3.2, 3.2, -0.12, 0.12, 2.9]],
    }),
    wallAcross(-2, -8, 3),
    wallAcross(47, -8, 3),
    pipes(-1.6, 15.6, -7.7),
    pipes(17, 40, -7.7, 2.5),
    // What came back
    own([1, -4.6], {
        draw({ inked }) {
            inked.box(3.2, 0.14, 2.4, C.wood, 0, 0, 0);
            inked.box(3.3, 0.1, 0.12, C.sun, 0, 0.14, 1.2);
        },
        boxes: [[-1.7, 1.7, -1.3, 1.3, 0.9]],
    }),
    crates([12.6, 14.3, -7.4, -6.2], 1.3),
    crates([44.4, 46.4, -2.2, -0.9], 1.3),
    boxes(3.6, -7.2, 5, 5),
    boxes(19, -7.1, 4, 2),
    beltFrame(BELT.x0, BELT.x1, BELT.z),
    // A bin at the end, for what fell off
    own([42.4, BELT.z], {
        draw({ inked }) {
            inked.box(1.5, 0.5, 1.6, TEAL, 0, 0, 0);
            inked.box(1.3, 0.04, 1.4, '#2b2444', 0, 0.48, 0);
        },
        boxes: [[-0.75, 0.75, -0.8, 0.8, 0.6]],
    }),
    // Nobody climbs in between the arms
    solid(20, 41, -4.5, -2.5, 1),
    ...ARMS.map(({ x }) =>
        drawn(({ inked, ticks }) => {
            // Low on the frame of the belt, so nothing on it is hidden
            inked.box(0.62, 0.42, 0.1, TEAL, x, 0.06, -1.36, {
                rot: [-0.25, 0, 0],
            });
            ticks.box(0.44, 0.32, 0.02, C.paper, x, 0.11, -1.29, {
                rot: [-0.25, 0, 0],
            });
        }),
    ),
    drawn(({ inked, glow }) => {
        inked.box(0.16, 0.8, 0.16, IRON, BUTTON.x, 0, -1.3);
        glow.cyl(0.13, 0.13, 0.08, '#6ee0a0', BUTTON.x, 0.8, -1.3);
    }),
    ...[4, 11].flatMap((x) => [hanging(x, -4.5), pool(x, -3.6)]),
    ...[22, 27, 32, 37, 43].flatMap((x) => [hanging(x, -5), pool(x, 0.2, 2.1)]),
];

export const map = placeOf(
    [
        { key: 'always', list: always },
        {
            key: 'front',
            list: [...front, ...south],
            sinks: ({ z }) => z < 2.85,
        },
        {
            key: 'between',
            list: [
                wallAcross(16, -8, -4.4, { h: 2.6 }),
                wallAcross(16, -0.6, 3, { h: 2.6 }),
            ],
        },
    ],
    BEGIN,
    {
        middle: -1,
        intro: {
            from: { x: 7.5, y: 3.6, z: 11 },
            at: { x: 7.5, y: 3.4, z: 3 },
            face: Math.PI,
        },
    },
);
