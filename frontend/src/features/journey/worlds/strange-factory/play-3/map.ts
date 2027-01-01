/** The staff room, the counter with four small robots, a long corridor, and the control room at its end. */
import { C } from '@/features/town/kit/draw';
import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { boxes, drawn, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import {
    BRICKS,
    clock,
    crates,
    gear,
    GOLD,
    hanging,
    hazard,
    IRON,
    kerb,
    night,
    PIPE,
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
import type { ThingId } from './state';

const STAFF: Area = [0, 20, -7, 4];
const HALL: Area = [20, 44, -4, 2];
const ROOM: Area = [44, 55, -7.5, 3.5];
export const BEGIN = { x: 2, z: 1.5, face: 1.8 };

export const THINGS: Record<ThingId, { x: number; z: number; y: number }> = {
    glasses: { x: 3, z: -4.6, y: 0.95 },
    helmet: { x: 8.1, z: -4.6, y: 0.95 },
    roll: { x: 12.6, z: 1.9, y: 0.6 },
};
export const PEOPLE = {
    cuc: { x: 5, z: -2.9, face: 0.2 },
    thoa: { x: 10, z: -3, face: 0 },
    vinh: { x: 14.4, z: 0.9, face: -0.2 },
    bolt: { x: 17.8, z: -2.2, face: -0.3 },
} as const;
/** Where the small robots wait. */
export const HOMES = [15.3, 16.4, 17.5, 18.6].map((x) => ({
    x,
    z: -4.8,
    face: 0,
}));

/** What is in the way, from west to east. You stand at `x`, and go on from `free`. */
export const JOBS = [
    { x: 23.2, free: 25.4, at: { x: 24.4, z: -1 } },
    { x: 28.1, free: 31, at: { x: 29.6, z: -1.4 } },
    { x: 32.6, free: 37, at: { x: 34.8, z: -0.9 } },
    { x: 40.3, free: 40.3, at: { x: 41.4, z: -3.2 } },
] as const;
export const DOOR_X = 24.4;
export const JET: Area = [28.9, 30.3, -4, 2];
export const OIL: Area = [33.2, 36.6, -3.9, 1.9];
export const WHEEL = { x: 41.4, y: 1.35, z: -3.35 };
export const GATE_X = 44;
/** It is a little smaller here than it will be in its own hall. */
export const REWORD = { x: 49.8, z: -5.4, scale: 0.86 };
export const PAPER = { x: 49.8, z: -2.7 };

const table = (x: number, z: number, w = 1.5) =>
    own([x, z], {
        draw({ inked }) {
            inked.box(w, 0.08, 0.8, C.wood, 0, 0.72, 0);
            for (const dx of [-1, 1])
                for (const dz of [-1, 1])
                    inked.box(
                        0.08,
                        0.72,
                        0.08,
                        '#8a5a3c',
                        dx * (w / 2 - 0.1),
                        0,
                        dz * 0.3,
                    );
        },
        boxes: [[-w / 2, w / 2, -0.4, 0.4, 0.8]],
    });

const always = [
    night,
    ...plates(STAFF, '#b39ab6', '#93799c'),
    ...plates(HALL),
    ...plates(ROOM, '#8f7fae', '#73639a'),
    hazard([20.1, 20.4, -4, 2]),
    wallAlong(0, 20, -7, { windows: [2, 5.5, 9, 12.4] }),
    wallAlong(20, 44, -4, { windows: [] }),
    wallAlong(44, 55, -7.5, { windows: [45.6, 54] }),
    wallAcross(0, -7, 4),
    wallAcross(20, -7, -4, { h: 3 }),
    wallAcross(55, -7.5, 3.5),
    wallAcross(44, -7.5, -4),
    kerb(0, 20, 4.1),
    kerb(20, 44, 2.1),
    kerb(44, 55, 3.6),
    own([20, 3], {
        draw({ inked }) {
            inked.box(0.24, 0.6, 2, BRICKS, 0, 0, 0);
        },
        boxes: [[-0.12, 0.12, -1, 1, 0.6]],
    }),
    own([44, 2.8], {
        draw({ inked }) {
            inked.box(0.24, 0.6, 1.6, BRICKS, 0, 0, 0);
        },
        boxes: [[-0.12, 0.12, -0.8, 0.8, 0.6]],
    }),
    clock(10.8, 2.2, -6.85, [1, 0]),
    // The staff room: tables, lockers, a board with a cup on it
    table(3, -4.8),
    table(8.1, -4.8),
    ...[0.9, 1.7].map((x) =>
        own([x, -6.3], {
            draw({ inked, ticks }) {
                inked.box(0.72, 1.9, 0.6, TEAL, 0, 0, 0);
                for (const y of [1.4, 1.5, 1.6])
                    ticks.box(0.4, 0.03, 0.01, C.ink, 0, y, 0.31);
            },
            boxes: [[-0.36, 0.36, -0.3, 0.3, 1.9]],
        }),
    ),
    own([5.6, -0.2], {
        draw({ inked }) {
            inked.box(2, 0.3, 0.7, '#c9645a', 0, 0.14, 0);
            inked.box(2, 0.4, 0.2, '#a84a44', 0, 0.44, 0.3);
        },
        boxes: [[-1, 1, -0.35, 0.4, 0.8]],
    }),
    // The counter
    own([17, -4], {
        draw({ inked, ticks }) {
            inked.box(5, 0.62, 0.5, TEAL, 0, 0, 0);
            inked.box(5.2, 0.1, 0.7, GOLD, 0, 0.62, 0);
            for (let x = -2.2; x < 2.4; x += 0.55)
                ticks.box(0.02, 0.5, 0.01, C.ink, x, 0.06, 0.26);
        },
        boxes: [[-2.55, 2.55, -0.3, 0.3, 0.7]],
    }),
    drawn((world) => gear(world, 17, 2.3, -6.8, 0.6)),
    rack([12.3, 13.7, -6.8, -6.1], 2.1),
    boxes(1.2, 3.2, 4, 3),
    crates([10, 11.6, 2.6, 3.5], 1),
    // The corridor
    pipes(20.2, 28.9, -3.7, 2.2),
    pipes(30.3, 43.8, -3.7, 2.2),
    // The broken pipe comes down the wall
    drawn(({ inked }) => {
        inked.add(new CylinderGeometry(0.16, 0.16, 2, 12), PIPE, {
            pos: [29.6, 1.4, -3.7],
        });
        for (const y of [0.5, 2.3])
            inked.add(new TorusGeometry(0.17, 0.06, 6, 14), GOLD, {
                pos: [29.6, y, -3.7],
                rot: [Math.PI / 2, 0, 0],
            });
    }),
    // The boiler
    own([41.4, -3.9], {
        draw({ inked, glow }) {
            inked.cyl(0.95, 0.95, 2.6, BRICKS, 0, 0, -0.9, { sides: 24 });
            inked.add(new SphereGeometry(0.95, 20, 10), BRICKS, {
                pos: [0, 2.6, -0.9],
                scale: [1, 0.5, 1],
            });
            for (const y of [0.3, 1.9])
                inked.cyl(1, 1, 0.14, GOLD, 0, y, -0.9, { sides: 24 });
            inked.cyl(0.07, 0.07, 0.6, TIN, 0, 1.35, 0.1, {
                rot: [Math.PI / 2, 0, 0],
            });
            glow.box(0.7, 0.36, 0.1, '#ff9a4a', 0, 0.5, 0.06);
        },
        boxes: [[-1, 1, -0.4, 0.2, 2.4]],
    }),
    // The control room
    drawn(({ inked, glow }) => {
        for (const [x, w] of [
            [45.4, 1.4],
            [54, 1.3],
        ]) {
            inked.box(w, 1, 0.7, TEAL, x, 0, -6.6);
            inked.box(w + 0.1, 0.1, 0.8, GOLD, x, 1, -6.6);
            for (let i = 0; i < 4; i++)
                glow.box(
                    0.14,
                    0.14,
                    0.06,
                    ['#ff8a7a', '#ffe48a', '#8ee0a8', '#8cc4ea'][i],
                    x - 0.42 + i * 0.28,
                    0.6,
                    -6.23,
                );
        }
        // Paper that runs over the floor
        for (const [x, z, r] of [
            [47, -2.6, 0.4],
            [52.2, -2, -0.5],
            [51.4, 0.6, 1],
            [48.2, 1.4, 0.2],
            [46, 0.2, -0.9],
        ])
            inked.box(0.5, 0.02, 0.66, C.paper, x, 0.005, z, {
                rot: [0, r, 0],
            });
    }),
    own([49.8, -5.4], {
        draw: () => {},
        boxes: [[-3, 3, -1, 1.6, 3]],
    }),
    ...[3, 9, 16].flatMap((x) => [hanging(x, -5.8), pool(x, -1.8, 2)]),
    ...[22, 31, 38].map((x) => pool(x, -1, 1.7)),
    pool(49.8, -1, 3),
];
/** What is left of a wall around a door that slides: what moves in it is drawn in the scene. */
const frame = (x: number) =>
    drawn(({ inked }) => {
        inked.box(0.4, 2.3, 0.3, IRON, x, 0, -3.85);
        inked.box(0.5, 0.7, 0.3, IRON, x, 0, 1.9);
    });

export const map = placeOf(
    [{ key: 'always', list: [...always, frame(DOOR_X), frame(GATE_X)] }],
    BEGIN,
    {
        middle: -1,
        intro: {
            from: { x: 9, y: 5.4, z: 7.5 },
            at: { x: 9.5, y: 1, z: -4 },
            face: 1.8,
        },
    },
);
