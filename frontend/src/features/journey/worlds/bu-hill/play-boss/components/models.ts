/** What only the boss has: a lid, seeds, pages, and what stands on the roofs. */
import { CapsuleGeometry, ConeGeometry, TorusGeometry } from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../../street/engine/models';
import { DECK, HOUSE7, PLANKS, TERRACE, THINGS, YARD_H } from '../data/map';

const STEEL = '#c9cbd8';
const WOOD = '#b87a52';
export const buildLid = () =>
    make((b) => {
        b.cyl(0.05, 0.3, 0.09, STEEL, 0, 0, 0, {
            sides: 24,
            rot: [Math.PI / 2, 0, 0],
        });
        b.add(new TorusGeometry(0.3, 0.022, 8, 28), '#9a9db0', {
            pos: [0, 0.045, -0.045],
        });
        b.add(ball(0.05, 12), C.red, { pos: [0, 0.045, 0.075] });
    });
export const buildSeed = () =>
    make((b) => {
        const id = b.add(new CapsuleGeometry(0.2, 0.34, 6, 14), '#3c3344', {
            scale: [1, 1, 0.55],
        });
        for (const x of [-0.1, 0, 0.1])
            b.add(new CapsuleGeometry(0.025, 0.42, 4, 8), C.cream, {
                pos: [x, 0, 0.085],
                scale: [1, 1, 0.9],
                id,
            });
    });
export const buildPage = () =>
    make((b) => {
        b.box(0.34, 0.46, 0.012, C.paper, 0, -0.23, 0);
        for (let i = 0; i < 4; i++)
            b.box(
                0.24 - (i % 2) * 0.06,
                0.02,
                0.016,
                '#a99fc0',
                -0.01,
                0.1 - i * 0.09,
                0,
            );
    });
export const buildPot = () =>
    make((b) => {
        b.cyl(0.24, 0.2, 0.26, STEEL, 0, 0, 0, { sides: 22 });
        b.cyl(0.26, 0.26, 0.03, '#9a9db0', 0, 0.26, 0, { sides: 22 });
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.06, 0.018, 6, 12), C.red, {
                pos: [side * 0.27, 0.19, 0],
            });
    });
/** A table you can look under. */
function table(b: Batch, w: number, d: number, h: number) {
    b.box(w, 0.07, d, '#e6a75a', 0, h - 0.07, 0);
    for (const x of [-1, 1])
        for (const z of [-1, 1])
            b.box(
                0.09,
                h - 0.07,
                0.09,
                WOOD,
                x * (w / 2 - 0.12),
                0,
                z * (d / 2 - 0.12),
            );
}
export const buildYardTable = () =>
    make((b) => {
        table(b, 1.9, 0.9, 0.95);
        b.cyl(0.13, 0.09, 0.09, C.blue, -0.5, 0.95, 0.1, { sides: 16 });
        b.cyl(0.13, 0.09, 0.09, C.pink, 0.45, 0.95, -0.05, { sides: 16 });
    });
export const buildDinner = () =>
    make((b) => {
        table(b, 3.3, 1.25, 0.8);
        b.cyl(0.26, 0.2, 0.26, STEEL, 0.1, 0.8, -0.1, { sides: 22 });
        b.add(ball(0.22, 14), C.paper, {
            pos: [0.1, 1.04, -0.1],
            scale: [1, 0.45, 1],
        });
        for (const [i, [x, z]] of (
            [
                [-1.3, 0.3],
                [-0.6, 0.35],
                [0.5, 0.35],
                [1.3, 0.25],
                [1.2, -0.35],
                [-0.35, -0.4],
            ] as const
        ).entries()) {
            b.cyl(
                0.14,
                0.09,
                0.09,
                [C.pink, C.blue, C.sun, C.teal][i % 4],
                x,
                0.8,
                z,
                { sides: 16 },
            );
            b.add(ball(0.1, 10), i % 2 ? C.paper : '#8cbf5f', {
                pos: [x, 0.89, z],
                scale: [1, 0.5, 1],
            });
        }
        b.cyl(0.24, 0.24, 0.03, C.cream, 0.95, 0.8, 0, { sides: 20 });
        for (const [x, z] of [
            [0.88, 0.03],
            [1.02, 0.04],
            [0.95, -0.07],
        ])
            b.add(ball(0.08, 10), C.sun, {
                pos: [x, 0.89, z],
                scale: [0.9, 1.2, 0.9],
            });
    });
/** Seven is the one with its light on. */
export const buildLight = () =>
    make((b) => {
        const [x, z] = HOUSE7;
        b.box(1.16, 0.86, 0.05, '#ffe58a', x + 4.6, YARD_H + 1.02, z + 0.14);
        b.add(new TorusGeometry(0.5, 0.055, 8, 30), '#ffe58a', {
            pos: [x + 2.95, YARD_H + 1.66, z + 0.2],
        });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            b.box(
                0.05,
                0.16,
                0.04,
                '#ffe58a',
                x + 2.95 + Math.sin(a) * 0.72,
                YARD_H + 1.66 + Math.cos(a) * 0.72 - 0.08,
                z + 0.2,
                { rot: [0, 0, -a] },
            );
        }
    });
/** Poles and wires over the terrace, and the bulbs on them. */
const POLES = [
    [TERRACE.x0 + 0.2, -6.7],
    [TERRACE.x1 - 0.2, -6.7],
    [TERRACE.x0 + 0.2, 4.7],
    [TERRACE.x1 - 0.2, 4.7],
] as const;
const sag = (k: number) => 3.1 - Math.sin(k * Math.PI) * 0.55;
export const buildWires = () => ({
    poles: make((b) => {
        for (const [x, z] of POLES)
            b.cyl(0.05, 0.07, 3.2, WOOD, x, 0, z, { sides: 8 });
        for (const [from, to] of [
            [0, 1],
            [0, 2],
            [1, 3],
        ] as const) {
            const [a, c] = [POLES[from], POLES[to]];
            b.tube(
                Array.from(
                    { length: 13 },
                    (_, i) =>
                        [
                            a[0] + ((c[0] - a[0]) * i) / 12,
                            sag(i / 12),
                            a[1] + ((c[1] - a[1]) * i) / 12,
                        ] as [number, number, number],
                ),
                0.015,
                INK,
            );
        }
    }),
    bulbs: make((b) => {
        for (const [from, to] of [
            [0, 1],
            [0, 2],
            [1, 3],
        ] as const) {
            const [a, c] = [POLES[from], POLES[to]];
            for (let i = 1; i < 12; i++)
                b.add(
                    ball(0.09, 10),
                    ['#ffe58a', '#ffb3c7', '#bfe8ff'][i % 3],
                    {
                        pos: [
                            a[0] + ((c[0] - a[0]) * i) / 12,
                            sag(i / 12) - 0.1,
                            a[1] + ((c[1] - a[1]) * i) / 12,
                        ],
                    },
                );
        }
    }),
});

/** A painted sun on the floor, pots along the walls, and a few pages already torn. */
export const buildDeck = () =>
    make((b) => {
        b.cyl(2.5, 2.5, 0.01, '#f0cfa4', 0, 0, -0.6, { sides: 40 });
        b.cyl(1.9, 1.9, 0.016, '#e8a77f', 0, 0, -0.6, { sides: 40 });
        b.cyl(1.1, 1.1, 0.022, '#f6dfb4', 0, 0, -0.6, { sides: 32 });
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            b.box(
                0.2,
                0.012,
                0.62,
                '#f0cfa4',
                Math.sin(a) * 2.95,
                0,
                -0.6 + Math.cos(a) * 2.95,
                { rot: [0, a, 0] },
            );
        }
        // Where Mrs. Sau sits down with you
        b.box(1.3, 0.34, 0.6, '#e9c9b2', -6.5, 0, 1.95);
        b.box(1.36, 0.06, 0.66, C.cream, -6.5, 0.3, 1.95);
        for (const [x, z, s] of DECK) plant(b, x, z, s);
        for (const [x, z, turn] of [
            [-5.2, -3.1, 0.6],
            [4.6, 1.6, 2.1],
            [6.4, -4, 0.2],
            [-3.9, 2.6, 1.2],
        ]) {
            b.box(0.4, 0.012, 0.54, C.paper, x, 0.006, z, {
                rot: [0, turn, 0],
            });
            for (let n = 0; n < 3; n++)
                b.box(
                    0.28,
                    0.006,
                    0.03,
                    '#a99fc0',
                    x + Math.sin(turn) * (n - 1) * 0.14,
                    0.02,
                    z + Math.cos(turn) * (n - 1) * 0.14,
                    { rot: [0, turn, 0] },
                );
        }
    });

function plant(b: Batch, x: number, z: number, s: number) {
    b.cyl(0.46 * s, 0.34 * s, 0.6 * s, C.clay, x, 0, z, { sides: 16 });
    b.cyl(0.5 * s, 0.5 * s, 0.1 * s, '#c8714c', x, 0.56 * s, z, { sides: 16 });
    for (const [dx, dy, dz, r] of [
        [0, 1.25, 0, 0.55],
        [-0.35, 1, 0.15, 0.4],
        [0.35, 1.05, 0.15, 0.4],
        [0, 1.65, 0, 0.38],
    ] as const)
        b.blob(
            r * s,
            dy > 1.2 ? C.leaf : C.leafDark,
            x + dx * s,
            dy * s,
            z + dz * s,
        );
}
/** A blanket over a crate, with somebody under it or not. */
const blanket = (color: string, stripe: string) =>
    make((b) => {
        b.add(ball(0.78, 20), color, {
            pos: [0, 0.36, 0],
            scale: [1.12, 1.05, 0.8],
        });
        b.cyl(0.9, 1.02, 0.3, color, 0, 0, 0, {
            sides: 14,
            scale: [1, 1, 0.72],
        });
        for (const y of [0.5, 0.78])
            b.add(
                new TorusGeometry(y > 0.6 ? 0.66 : 0.8, 0.035, 6, 30),
                stripe,
                {
                    pos: [0, y, 0],
                    rot: [Math.PI / 2, 0, 0],
                    scale: [1.1, 0.8, 1],
                },
            );
        for (let i = 0; i < 10; i++)
            b.box(
                0.05,
                0.14,
                0.05,
                stripe,
                Math.sin(i * 0.628) * 1.02,
                0,
                Math.cos(i * 0.628) * 0.74,
            );
    });
export const buildRoofs = () => ({
    still: make((b) => {
        const { tank, chimney, plants, bench } = THINGS;
        // A water tank on legs, with a ladder at the front
        for (const x of [-0.5, 0.5])
            for (const z of [-0.5, 0.5])
                b.box(0.12, 0.5, 0.12, WOOD, tank.x + x, 0, tank.z + z);
        b.cyl(0.82, 0.82, 1.35, '#6fb2cf', tank.x, 0.5, tank.z, { sides: 26 });
        for (const y of [0.75, 1.5])
            b.add(new TorusGeometry(0.83, 0.035, 8, 34), '#3f7d9c', {
                pos: [tank.x, y, tank.z],
                rot: [Math.PI / 2, 0, 0],
            });
        b.cyl(0.2, 0.86, 0.2, '#4f8fb0', tank.x, 1.85, tank.z, { sides: 26 });
        for (const x of [-0.2, 0.2])
            b.box(0.05, 2, 0.05, C.sun, tank.x + x, 0, tank.z + 0.92, {
                rot: [-0.06, 0, 0],
            });
        for (let i = 0; i < 6; i++)
            b.box(
                0.42,
                0.05,
                0.05,
                C.sun,
                tank.x,
                0.25 + i * 0.3,
                tank.z + 0.92,
            );
        for (const from of PLANKS)
            for (const z of [-1.02, 1.02]) {
                for (const x of [0.15, 1.5, 2.85])
                    b.cyl(0.05, 0.06, 0.75, WOOD, from + x, 0, z, { sides: 8 });
                b.tube(
                    [0, 1, 2, 3, 4, 5, 6].map((i) => [
                        from + 0.15 + i * 0.45,
                        i % 3 ? 0.56 : 0.68,
                        z,
                    ]),
                    0.022,
                    C.cream,
                );
            }
        // A chimney
        b.box(0.95, 1.7, 0.95, '#d9704f', chimney.x, 0, chimney.z);
        for (let row = 0; row < 5; row++)
            for (const x of [-0.24, 0.24])
                b.box(
                    0.4,
                    0.03,
                    0.02,
                    '#a84f38',
                    chimney.x + x + (row % 2) * 0.08,
                    0.25 + row * 0.3,
                    chimney.z + 0.485,
                );
        b.box(1.12, 0.16, 1.12, C.cream, chimney.x, 1.7, chimney.z);
        b.cyl(0.2, 0.24, 0.35, C.clay, chimney.x, 1.86, chimney.z, {
            sides: 12,
        });
        for (const { x, z } of plants) plant(b, x, z, 1.15);
        // A bench with a high back
        b.box(2, 0.09, 0.55, '#e6a75a', bench.x, 0.48, bench.z);
        for (let i = 0; i < 3; i++)
            b.box(
                2,
                0.2,
                0.07,
                '#e6a75a',
                bench.x,
                0.62 + i * 0.26,
                bench.z - 0.26,
            );
        for (const x of [-0.85, 0.85])
            b.box(0.1, 1.35, 0.1, WOOD, bench.x + x, 0, bench.z - 0.24);
        for (const x of [-0.85, 0.85])
            b.box(0.1, 0.48, 0.1, WOOD, bench.x + x, 0, bench.z + 0.2);
        // A little washing line behind the last roof, and small pots
        for (const [x, z] of [
            [21.2, 3.2],
            [34.2, 3.2],
            [13, -4.2],
            [47.2, -4.2],
            [26, 3.3],
            [39, 3.3],
        ])
            plant(b, x, z, 0.5);
        // The houses under the roofs
        for (const [x, color] of [
            [17, '#86b6e0'],
            [30, '#f4cf6a'],
            [43, '#f2a3c0'],
        ] as const) {
            b.box(10.2, 3, 0.2, color, x, -3.05, 4.25);
            for (const dx of [-3, 0, 3]) {
                b.box(1.3, 1.1, 0.1, C.cream, x + dx, -1.6, 4.36);
                b.box(1.1, 0.9, 0.14, '#ffe3a0', x + dx, -1.5, 4.36);
            }
        }
    }),
    red: blanket('#d9433f', '#ffe1c9'),
    blue: blanket('#4f7fc4', '#dcecff'),
    shade: make((b) => b.cyl(1, 1, 0.012, '#351d2d', 0, 0, 0, { sides: 30 })),
    stars: make((b) => {
        for (let i = 0; i < 5; i++)
            b.add(new ConeGeometry(0.07, 0.16, 4), C.sun, {
                pos: [Math.sin(i * 1.256) * 0.4, 0, Math.cos(i * 1.256) * 0.4],
            });
    }),
});
