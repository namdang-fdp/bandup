/** The dining car as he wants it: a small desert, a floor that runs, and the beach in the end. */
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/engine/palette';
import { drawn, ground, own, solid } from '../../../../street/data/parts';
import type { Point, StreetMap } from '../../../../street/chapter';
import { PAINT as P } from '../../place/carriages';
import { SKIES } from '../../place/sky';
import type { SpotId } from './talk';

/* The desert */

export const WIDE = 30;
export const DEEP = 6;
export const TALL = 4.3;
export const BEGIN = { x: 9, z: 1, face: 0.6, yaw: 0 };
/** He stands there, as high as the ceiling. */
export const GIANT = { x: 14.6, z: -3.6 };
/** In front of him. */
export const BEFORE = { x: 13.2, z: -0.9 };
export const DOORS = { green: 5.4, red: 11 };
export const CLOCK: Point = { x: 8.2, z: -5.8, y: 2.65 };
/** Under the clock. */
export const AT_CLOCK = { x: 8.6, z: -3.6 };
export const TABLES = { one: 4.6, two: 11.2, z: 2.6 };
export const BENCH = { x: 1.6, z: 4.4 };
/** Kitchen tiles in the corner. */
const KITCHEN = [24, 30, -6, -2.2] as const;
export const SPOTS: Record<SpotId, Point> = {
    green: { x: DOORS.green, z: -4.8, y: 1.3 },
    red: { x: DOORS.red, z: -4.8, y: 1.3 },
    top2: { x: TABLES.two, z: 2, y: 1.2 },
    behind2: { x: TABLES.two + 2, z: 2.6, y: 0.8 },
    behind1: { x: TABLES.one + 2, z: 2.6, y: 0.8 },
    whole: { x: 18.8, z: -4, y: 2 },
    broken: { x: 21.8, z: -4, y: 2 },
    kitchen: { x: 26, z: -4, y: 2 },
    blue: { x: 15.4, z: 2.6, y: 0.5 },
    wet: { x: 19.2, z: 2.6, y: 0.5 },
    floor: { x: 23, z: 2.6, y: 0.5 },
};
/** Where you read each paper. */
export const READS = [
    { x: 8.6, z: 0 },
    { x: 8.6, z: 0.4 },
    { x: 20, z: 0 },
    { x: 19, z: 0 },
] as const;
/** The page flies round these. */
export const ROUND = [
    { x: 7, z: -1.5 },
    { x: 13, z: 1.2 },
    { x: 18.5, z: -0.6 },
    { x: 13, z: 4 },
] as const;

/* The running floor: you go west */

export const BELT = { x0: 86, x1: 172, half: 3 };
export const GATE_X = [158, 146, 134, 122, 110, 98] as const;
/** As far as it can carry you back from a gate. */
export const BACK = 8.5;

/* The beach */

export const SHORE = { x: 260, z: 0 };

const door = (x: number, color: string): Placed =>
    drawn(
        ({ inked }) => {
            inked.box(1.7, 2.7, 0.14, P.woodDark, 0, 0, 0);
            inked.box(1.36, 2.46, 0.12, color, 0, 0, 0.06);
            for (const y of [0.25, 1.35])
                inked.box(0.96, 0.9, 0.06, color, 0, y, 0.12);
            inked.blob(0.08, P.gold, 0.5, 1.2, 0.18, { facets: 1 });
        },
        [x, -5.8],
    );
const table = (x: number, n: number): Placed =>
    own([x, TABLES.z], {
        draw({ inked, sign }) {
            inked.cyl(0.08, 0.1, 0.72, P.gold, 0, 0, 0, { sides: 8 });
            inked.box(1.4, 0.07, 1.05, P.cloth, 0, 0.72, 0);
            inked.cyl(0.16, 0.16, 0.02, '#ffffff', -0.35, 0.79, 0.1);
            inked.box(0.42, 0.42, 0.06, '#351d2d', 0.2, 0.79, -0.15);
            sign(`${n}`, 0.36, 0.36, 0.2, 1, -0.115, {
                background: '#ffb648',
                color: '#351d2d',
            });
            // The chair has its back to the east
            inked.box(0.55, 0.42, 0.6, P.seat, 1.05, 0, 0);
            inked.box(0.12, 1, 0.62, P.seat, 1.36, 0, 0);
        },
        boxes: [
            [-0.7, 0.7, -0.52, 0.52, 0.8],
            [0.78, 1.44, -0.32, 0.32, 1],
        ],
    });
const dune = (x: number, z: number, r: number): Placed =>
    drawn(
        ({ inked }) =>
            inked.blob(r, '#eec27a', 0, -r * 0.1, 0, {
                facets: 3,
                scale: [1.5, 0.32, 0.9],
            }),
        [x, z],
    );
const lampAt = (x: number, whole: boolean): Placed =>
    own([x, -4.7], {
        draw({ inked }) {
            inked.cyl(0.26, 0.32, 0.07, P.iron, 0, 0, 0);
            if (whole) {
                inked.cyl(0.04, 0.04, 1.5, P.gold, 0, 0.05, 0, { sides: 8 });
                inked.cyl(0.2, 0.42, 0.44, '#e0b184', 0, 1.5, 0);
                return;
            }
            inked.cyl(0.04, 0.04, 0.8, P.gold, 0, 0.05, 0, { sides: 8 });
            inked.cyl(0.04, 0.04, 0.7, P.gold, 0.25, 0.75, 0, {
                sides: 8,
                rot: [0, 0, -1.2],
            });
            inked.cyl(0.2, 0.42, 0.44, '#9a8f9f', 0.75, 0.75, 0, {
                rot: [0, 0, -1.9],
            });
            for (const [a, b] of [
                [0.5, 0.3],
                [0.8, 0.5],
                [0.35, 0.55],
            ])
                inked.box(0.16, 0.02, 0.1, '#cfe8f5', a, 0.01, b);
        },
        boxes: [[-0.3, 0.3, -0.3, 0.3, 1.6]],
    });

const desert: readonly Placed[] = [
    ground(0, WIDE, -DEEP, DEEP, { color: '#f2cf8f' }),
    drawn(
        ({ inked, ticks, glow }) => {
            // The wall at the back: still the dining car, only much too long
            inked.box(WIDE, 1.1, 0.16, P.woodDark, 0, 0, -6);
            inked.box(WIDE, TALL - 1.1, 0.16, '#8a3b4f', 0, 1.1, -6.02);
            inked.box(WIDE, 0.12, 0.26, P.gold, 0, 1.1, -5.96);
            inked.box(WIDE + 0.4, 0.16, 0.36, P.gold, 0, TALL, -6);
            for (let x = -14.6; x < 15; x += 0.8)
                ticks.box(0.025, 0.8, 0.012, '#5b3040', x, 0.15, -5.91);
            for (const x of [-13, 5.6, 8.6, 13.2]) {
                inked.box(2, 1.5, 0.1, P.gold, x, 1.7, -5.92);
                glow.box(1.76, 1.26, 0.04, '#ffd9a8', x, 1.82, -5.86);
                for (const s of [-1, 1])
                    inked.box(0.3, 1.4, 0.1, P.seat, x + s * 0.82, 1.75, -5.82);
            }
            for (const s of [-1, 1]) {
                inked.box(0.16, 1.4, 12, P.wine, s * (WIDE / 2 + 0.08), 0, 0);
                inked.box(
                    0.26,
                    0.1,
                    12.2,
                    P.gold,
                    s * (WIDE / 2 + 0.08),
                    1.4,
                    0,
                );
            }
            inked.box(WIDE, 0.34, 0.16, P.wine, 0, 0, 6.05);
            inked.box(WIDE + 0.4, 0.08, 0.26, P.gold, 0, 0.34, 6.05);
            // Ripples in the sand
            for (let i = 0; i < 46; i++)
                ticks.box(
                    0.9 + (i % 3) * 0.4,
                    0.008,
                    0.035,
                    '#d9a95e',
                    ((i * 7.7) % 29) - 14.4,
                    0.004,
                    ((i * 3.1) % 11) - 5,
                );
        },
        [WIDE / 2, 0],
    ),
    solid(-1, 0, -6, 6, 3),
    solid(WIDE, WIDE + 1, -6, 6, 3),
    solid(-1, WIDE + 1, -7, -5.6, 3),
    solid(-1, WIDE + 1, 6, 7, 3),
    solid(GIANT.x - 1.3, GIANT.x + 1.3, GIANT.z - 1.3, GIANT.z + 1, 3),
    dune(2.5, -3.6, 1.6),
    dune(16.5, 5.4, 1.5),
    dune(28.4, 4.4, 2),
    dune(8.2, 5.6, 1.1),
    door(DOORS.green, '#3f9a68'),
    door(DOORS.red, '#d8405a'),
    table(TABLES.one, 1),
    table(TABLES.two, 2),
    drawn(
        ({ inked }) => {
            for (let n = 0; n < 6; n++)
                for (let m = 0; m < 4; m++)
                    inked.box(
                        0.98,
                        0.03,
                        0.92,
                        (n + m) % 2 ? '#f3e9f2' : '#a9a0b4',
                        n - 2.5,
                        0,
                        m * 0.95 - 1.4,
                    );
            inked.box(2.6, 0.9, 0.8, '#e9dcea', 1.5, 0, -1.55);
            inked.box(2.7, 0.08, 0.9, P.steel, 1.5, 0.9, -1.52);
            inked.cyl(0.34, 0.3, 0.42, '#8fb0d8', 1.1, 0.98, -1.5);
        },
        [(KITCHEN[0] + KITCHEN[1]) / 2, (KITCHEN[2] + KITCHEN[3]) / 2],
    ),
    solid(27.2, 29.8, -6, -5.2, 1),
    lampAt(SPOTS.whole.x, true),
    lampAt(SPOTS.broken.x, false),
    lampAt(SPOTS.kitchen.x, true),
    // An and Pebble watch from here
    own([BENCH.x, BENCH.z], {
        draw({ inked }) {
            inked.box(2.3, 0.4, 0.6, P.woodDark, 0, 0, 0);
            inked.box(2.3, 0.1, 0.66, P.seat, 0, 0.4, 0);
        },
        boxes: [[-1.15, 1.15, -0.33, 0.33, 0.5]],
    }),
];

const middle = (BELT.x0 + BELT.x1) / 2;
const long = BELT.x1 - BELT.x0;
const belt: readonly Placed[] = [
    ground(BELT.x0, BELT.x1, -BELT.half, BELT.half, { color: '#7d4a6b' }),
    drawn(
        ({ inked, ticks, glow }) => {
            inked.box(long, 0.9, 0.16, P.woodDark, 0, 0, -3.1);
            inked.box(long, 1.9, 0.16, '#8a3b4f', 0, 0.9, -3.12);
            inked.box(long, 0.1, 0.26, P.gold, 0, 0.9, -3.06);
            inked.box(long, 0.14, 0.34, P.gold, 0, 2.8, -3.1);
            for (let x = 3 - long / 2; x < long / 2; x += 6) {
                inked.box(1.9, 1.1, 0.1, P.gold, x, 1.3, -3.02);
                glow.box(1.7, 0.9, 0.04, '#ffd9a8', x, 1.4, -2.96);
            }
            for (const z of [-1, 1])
                ticks.box(long, 0.012, 0.06, '#f0b93f', 0, 0.012, z);
            inked.box(long, 0.3, 0.16, P.wine, 0, 0, 3.1);
            inked.box(long, 0.08, 0.26, P.gold, 0, 0.3, 3.1);
        },
        [middle, 0],
    ),
    solid(BELT.x0, BELT.x1, -3.6, -2.9, 3),
    solid(BELT.x0, BELT.x1, 2.9, 3.6, 3),
    // Three ways through every door, and no way to change your mind in it
    ...GATE_X.map((x) =>
        own([x, 0], {
            draw({ inked }) {
                for (const z of [-3, -1, 1, 3])
                    inked.box(0.3, z > 0 ? 1.1 : 2.5, 0.2, P.woodDark, 0, 0, z);
                inked.box(0.34, 0.24, 4, P.gold, 0, 2.5, -1.05);
                for (const z of [-1, 1])
                    inked.box(1.3, 0.34, 0.12, P.gold, 0.5, 0, z);
            },
            boxes: [
                [-0.15, 1.15, -1.1, -0.9, 2],
                [-0.15, 1.15, 0.9, 1.1, 2],
            ],
        }),
    ),
];

const beach: readonly Placed[] = [
    ground(SHORE.x - 30, SHORE.x + 30, -5, 12, { color: '#f5dca6' }),
    drawn(
        ({ inked, ticks }) => {
            for (const [x, z, r] of [
                [-9, 4.6, 1.4],
                [10, 5, 1.8],
                [3, 7, 1.2],
            ])
                inked.blob(r, '#eecb8c', x, -r * 0.14, z, {
                    facets: 3,
                    scale: [1.5, 0.3, 0.9],
                });
            for (let i = 0; i < 30; i++)
                ticks.box(
                    0.7,
                    0.008,
                    0.035,
                    '#dcb877',
                    ((i * 5.3) % 24) - 12,
                    0.004,
                    ((i * 2.3) % 9) - 3,
                );
            for (const [i, x] of [-4.6, 2.6, 5.8].entries())
                inked.blob(
                    0.14,
                    i % 2 ? '#f2a3c0' : '#fff4e6',
                    x,
                    0.06,
                    1.8 + i * 0.4,
                    { facets: 1, scale: [1, 0.5, 1] },
                );
            // The last carriage of the train, at the end of the line
            inked.box(7, 2.3, 2.6, P.wine, -12.4, 0.5, 1.6);
            inked.box(7.3, 0.24, 3, P.gold, -12.4, 2.8, 1.6);
            inked.box(7.05, 0.7, 2.66, P.green, -12.4, 0.5, 1.6);
            for (const x of [-14.6, -12.4, -10.2])
                inked.box(1.3, 0.8, 0.05, C.glassLit, x, 1.55, 2.94);
            for (const x of [-14.6, -10.2])
                inked.cyl(0.42, 0.42, 0.16, P.iron, x, 0.02, 2.9, {
                    rot: [Math.PI / 2, 0, 0],
                    sides: 16,
                });
        },
        [SHORE.x, SHORE.z],
    ),
];

const groups = [{ key: 'always', list: [...desert, ...belt, ...beach] }];
export const map: StreetMap = {
    place: toPlace(
        groups.flatMap(({ list }) => list),
        BEGIN,
    ),
    groups,
    rooms: [],
    roofs: [],
    toys: [],
    puddles: [[0, -200, 0.1]],
    sheets: [],
    crates: [],
    lamps: [],
    shines: [{ x: 0, z: -200, w: 0.1, color: '#ffcf7a' }],
    middle: 0,
    mood: SKIES.evening.mood,
    dry: true,
};
