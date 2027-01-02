/** On top of the train. It lies next to the carriages on the map, far enough away that nobody sees both. */
import type { Point } from '../../../../street/chapter';
import { drawn, ground, own, solid } from '../../../../street/data/parts';
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/engine/palette';
import { PAINT as P } from '../../place/carriages';
import { LONG } from '../../place/map';

/** Metres from a place in a carriage to the place above it. */
export const UP = 80;
/** Half as wide as the part you can walk on. */
export const WIDE = 1.5;
/** Inside: the ladder up, and where you come down. */
export const LADDER: Point = { x: 44.7, z: -1.75, y: 1.1 };
export const DOWN: Point = { x: 91.3, z: -1.1, y: 0.6 };
export const START = { x: UP + LADDER.x, z: 0, face: -Math.PI / 2 };
/** Between carriage 4 and 3 there is nothing to stand on. */
export const HOLE = { x0: 109.25, x1: 110.75 };
export const BELL: Point = { x: 111.5, z: -1.55, y: 1.6 };
/** Two lanes in the third carriage, and where the soup is. Going west, left is towards you. */
export const LANES = { x0: 101.6, x1: 106.4 };
export const SOUP = { x0: 102.6, x1: 105.4, z0: 0.1 };
export const CHIMNEY: Point = { x: 92.6, z: -0.75, y: 1.7 };
export const MARKS: Point = { x: 96.6, z: 0.7, y: 0.1 };
export const HATCH: Point = { x: 94.4, z: 0.9, y: 0.1 };
/** Where each sign stands, and where you get on again after it went wrong. */
export const POSTS: readonly number[] = [122.2, 117.6, 108.2, 99.2];
export const AGAIN: readonly number[] = [124.4, 115.5, 107.8, 99];

const WEST = UP + LONG;
const EAST = UP + 5 * LONG;
const roof = (x0: number, x1: number, color: string): Placed[] => {
    const w = x1 - x0;
    return [
        ground(x0, x1, -1.9, 1.9, { color }),
        drawn(
            ({ inked, ticks, glow }) => {
                inked.box(w, 0.26, 3.9, P.wine, 0, -0.28, 0);
                for (const s of [-1, 1]) {
                    inked.box(w, 0.1, 0.14, P.gold, 0, 0, s * 1.86);
                    inked.box(w, 1.9, 0.1, P.green, 0, -2.16, s * 1.84);
                    inked.box(w, 0.1, 0.16, P.gold, 0, -1.2, s * 1.85);
                }
                for (let x = 1.2 - w / 2; x < w / 2 - 0.9; x += 2)
                    glow.box(1.1, 0.66, 0.03, C.glassLit, x, -1.05, 1.9);
                // Ribs, so you see how fast you are
                for (let x = 0.5 - w / 2; x < w / 2; x += 1)
                    ticks.box(0.05, 0.012, 3.5, P.wineDark, x, 0.004, 0);
                for (const x of [1 - w / 2, w / 2 - 1])
                    inked.cyl(0.34, 0.34, 0.1, P.iron, x, -2.5, 1.9, {
                        rot: [Math.PI / 2, 0, 0],
                        sides: 16,
                    });
            },
            [(x0 + x1) / 2, 0],
        ),
    ];
};
const post = (x: number): Placed =>
    drawn(
        ({ inked, ticks }) => {
            for (const s of [-0.62, 0.62])
                inked.cyl(0.04, 0.05, 1.5, P.iron, 0, 0, s, { sides: 8 });
            inked.box(0.06, 0.74, 1.6, '#ffd34f', 0, 0.9, 0);
            for (let i = 0; i < 3; i++)
                ticks.box(
                    0.02,
                    0.07,
                    i === 2 ? 0.7 : 1.2,
                    C.ink,
                    0.045,
                    1.42 - i * 0.2,
                    0,
                );
        },
        [x, -1.15],
    );
const plate = (x: number): Placed =>
    drawn(
        ({ inked, ticks }) => {
            inked.box(0.9, 0.08, 1.6, P.iron, 0, -0.07, 0);
            for (let i = 0; i < 3; i++)
                ticks.box(
                    0.05,
                    0.012,
                    1.4,
                    P.steel,
                    -0.25 + i * 0.25,
                    0.014,
                    0,
                );
        },
        [x, 0],
    );

export const roofs: readonly Placed[] = [
    ...roof(WEST, 99.8, '#a63c58'),
    ...roof(100.2, HOLE.x0, '#9a3852'),
    ...roof(HOLE.x1, 119.8, '#a63c58'),
    ...roof(120.2, EAST, '#9a3852'),
    plate(100),
    plate(120),
    // The sides
    solid(WEST - 1, EAST, -WIDE - 0.6, -WIDE, 2),
    solid(WEST - 1, EAST, WIDE, WIDE + 0.6, 2),
    solid(WEST - 0.6, WEST, -3, 3, 2),
    solid(START.x + 2.6, START.x + 3, -3, 3, 2),
    ...POSTS.map(post),
    // The ladder you came up by
    drawn(
        ({ inked }) => {
            for (const s of [-0.22, 0.22])
                inked.cyl(0.03, 0.03, 0.8, P.gold, s, 0, 0, { sides: 8 });
            inked.box(0.8, 0.05, 0.7, P.iron, 0, 0, 0.35);
        },
        [START.x + 1, -1.2],
    ),
    // The net between the carriages
    drawn(
        ({ inked, ticks }) => {
            inked.box(1.4, 0.05, 3, '#f0e2c4', 0, -0.95, 0);
            for (let i = -3; i <= 3; i++)
                ticks.box(1.4, 0.01, 0.04, '#b87a52', 0, -0.89, i * 0.42);
            for (const s of [-1, 1])
                inked.box(0.06, 0.2, 3.2, P.gold, s * 0.72, -0.2, 0);
        },
        [(HOLE.x0 + HOLE.x1) / 2, 0],
    ),
    // Two lanes
    own([(LANES.x0 + LANES.x1) / 2, 0], {
        draw({ inked, ticks }) {
            const w = LANES.x1 - LANES.x0;
            inked.box(w, 0.75, 0.16, P.woodDark, 0, 0, 0);
            inked.box(w + 0.06, 0.07, 0.24, P.gold, 0, 0.75, 0);
            for (let x = 0.5 - w / 2; x < w / 2; x += 0.7)
                ticks.box(0.03, 0.66, 0.01, C.ink, x, 0.05, 0.09);
        },
        boxes: [
            [
                (LANES.x0 - LANES.x1) / 2,
                (LANES.x1 - LANES.x0) / 2,
                -0.1,
                0.1,
                0.9,
            ],
        ],
    }),
    own([CHIMNEY.x, CHIMNEY.z], {
        draw({ inked }) {
            inked.box(0.95, 1.5, 0.95, '#b8624a', 0, 0, 0);
            for (let y = 0.25; y < 1.4; y += 0.3)
                inked.box(0.99, 0.03, 0.99, '#8a4436', 0, y, 0);
            inked.box(1.12, 0.16, 1.12, P.iron, 0, 1.5, 0);
        },
        boxes: [[-0.5, 0.5, -0.5, 0.5, 2]],
    }),
    // Behind it
    drawn(
        ({ inked }) => {
            inked.box(0.8, 0.03, 0.66, C.ink, 0, 0, 0);
            for (const s of [-0.22, 0.22])
                inked.cyl(0.035, 0.035, 0.95, P.gold, s, 0, -0.26, {
                    sides: 8,
                });
            for (const y of [0.3, 0.62])
                inked.box(0.46, 0.04, 0.05, P.gold, 0, y, -0.26);
        },
        [DOWN.x, DOWN.z],
    ),
    // Where it was: two holes and a clean patch
    drawn(
        ({ inked, ticks }) => {
            ticks.box(1, 0.012, 0.8, '#d98a98', 0, 0.006, 0);
            for (const s of [-0.24, 0.24])
                inked.cyl(0.07, 0.07, 0.03, C.ink, s, 0, -0.2, { sides: 10 });
        },
        [MARKS.x, MARKS.z],
    ),
    drawn(
        ({ inked }) => {
            inked.box(0.9, 0.1, 0.8, P.steel, 0, 0, 0);
            inked.box(0.14, 0.14, 0.14, P.gold, 0, 0.1, 0.25);
        },
        [HATCH.x, HATCH.z],
    ),
    // The post of the bell
    drawn(
        ({ inked }) => {
            inked.cyl(0.05, 0.06, 2, P.iron, 0, 0, -0.2, { sides: 8 });
            inked.box(0.07, 0.07, 0.5, P.iron, 0, 1.95, 0);
        },
        [BELL.x, BELL.z],
    ),
];

/** In the luggage car, up to the roof. */
export const ladder: Placed = drawn(
    ({ inked, glow }) => {
        for (const s of [-0.24, 0.24])
            inked.box(0.06, 2.5, 0.06, P.gold, s, 0, 0);
        for (let y = 0.25; y < 2.4; y += 0.32)
            inked.box(0.5, 0.05, 0.05, P.gold, 0, y, 0);
        glow.box(0.7, 0.05, 0.5, C.glassLit, 0, 2.5, 0);
    },
    [LADDER.x, LADDER.z],
);
