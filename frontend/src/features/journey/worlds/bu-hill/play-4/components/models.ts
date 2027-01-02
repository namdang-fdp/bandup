/** What only chapter 4 has: the cart, the box, the cat in the window, and the street for running. */
import { ConeGeometry, TorusGeometry } from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../../street/engine/models';
import { PIECE } from '../engine/chase';

const FUR = '#3a3040';
const KRAFT = '#d9a066';
const STONE = '#d8c3cf';
const PLANK = '#b87a52';

/* The cart and its box */
export const BOX = { w: 1, h: 0.72, d: 0.78, y: 0.56 };
export const buildCart = () => ({
    tray: make((b) => {
        b.box(1.15, 0.1, 1.5, PLANK, 0, 0.42, 0);
        for (const x of [-0.56, 0.56])
            b.box(0.06, 0.2, 1.5, C.pink, x, 0.48, 0);
        b.box(1.15, 0.2, 0.06, C.pink, 0, 0.48, 0.73);
        for (const x of [-0.42, 0.42])
            b.box(0.06, 0.75, 0.06, PLANK, x, 0.5, -0.82, {
                rot: [-0.45, 0, 0],
            });
        b.box(1, 0.07, 0.07, C.sun, 0, 1.12, -0.99);
    }),
    wheel: make((b) => {
        b.add(new TorusGeometry(0.25, 0.055, 8, 22), INK, {
            rot: [0, Math.PI / 2, 0],
        });
        b.cyl(0.07, 0.07, 0.12, C.sun, 0, -0.06, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 10,
        });
        for (let i = 0; i < 3; i++)
            b.box(0.04, 0.48, 0.05, PLANK, 0, -0.24, 0, {
                rot: [(i * Math.PI) / 3, 0, 0],
            });
    }),
    box: make((b) => {
        const { w, h, d } = BOX;
        b.box(w, 0.04, d, KRAFT, 0, 0, 0);
        for (const side of [-1, 1]) {
            b.box(0.04, h, d, KRAFT, (side * w) / 2, 0, 0);
            b.box(w, h, 0.04, KRAFT, 0, 0, (side * d) / 2);
            // A rabbit, so you know whose it is
            b.add(ball(0.13, 14), C.paper, {
                pos: [0, 0.3, (side * d) / 2 + side * 0.03],
                scale: [1, 0.85, 0.15],
            });
            for (const x of [-0.055, 0.055])
                b.add(ball(0.045, 10), x < 0 ? C.paper : C.pink, {
                    pos: [x, 0.49, (side * d) / 2 + side * 0.03],
                    scale: [0.75, 2.3, 0.3],
                });
            for (const x of [-0.045, 0.045])
                b.add(ball(0.014, 8), INK, {
                    pos: [x, 0.31, (side * d) / 2 + side * 0.055],
                });
        }
    }),
    lid: make((b) => {
        const { w, d } = BOX;
        b.box(w + 0.08, 0.05, d + 0.08, '#c98b52', 0, 0, 0);
        b.box(0.16, 0.056, d + 0.09, '#f3dcae', 0, 0, 0);
    }),
});

/* The window of number 1 */
export const buildWindow = () => ({
    bay: make((b) => {
        b.box(1.5, 0.07, 0.5, C.cream, 0, 0, 0.25);
        b.box(1.5, 0.07, 0.5, C.cream, 0, 1.06, 0.25);
        for (const x of [-0.71, 0.71])
            b.box(0.07, 1, 0.5, C.cream, x, 0.07, 0.25);
        b.box(1.36, 1, 0.02, '#ffe9b0', 0, 0.07, 0.1);
        // A curtain on each side
        for (const side of [-1, 1])
            for (let i = 0; i < 3; i++)
                b.cyl(
                    0.045,
                    0.06,
                    0.98,
                    C.pink,
                    side * (0.62 - i * 0.075),
                    0.08,
                    0.08,
                    { sides: 8 },
                );
    }),
    sleeps: make((b) => {
        const id = b.add(ball(0.25, 18), FUR, {
            pos: [0.05, 0.15, 0],
            scale: [1.35, 0.62, 0.8],
        });
        b.add(ball(0.13, 16), FUR, {
            pos: [-0.24, 0.13, 0.1],
            scale: [1.1, 0.85, 0.95],
            id,
        });
        for (const side of [-1, 1]) {
            b.add(new ConeGeometry(0.045, 0.1, 5), FUR, {
                pos: [-0.24 + side * 0.08, 0.25, 0.1],
                rot: [0, 0, side * -0.25],
            });
            // Shut eyes
            b.box(
                0.055,
                0.012,
                0.01,
                C.sun,
                -0.24 + side * 0.055,
                0.135,
                0.222,
            );
        }
        b.add(ball(0.014, 8), C.pink, { pos: [-0.24, 0.1, 0.225] });
        b.tube(
            [
                [0.34, 0.06, 0.05],
                [0.2, 0.05, 0.22],
                [0, 0.05, 0.25],
                [-0.1, 0.05, 0.24],
            ],
            0.032,
            FUR,
        );
    }),
    z: make((b) => {
        b.box(0.11, 0.022, 0.02, '#4f5fa8', 0, 0.1, 0);
        b.box(0.11, 0.022, 0.02, '#4f5fa8', 0, 0, 0);
        b.box(0.14, 0.022, 0.02, '#4f5fa8', 0, 0.05, 0, { rot: [0, 0, 0.85] });
    }),
    bowl: make((b) => {
        b.cyl(0.15, 0.1, 0.1, C.pink, 0, 0, 0, { sides: 18 });
        b.add(ball(0.06, 10), '#f08a3c', {
            pos: [0.02, 0.11, 0],
            scale: [1.5, 0.6, 0.6],
        });
        b.add(new ConeGeometry(0.05, 0.08, 4), '#f08a3c', {
            pos: [0.13, 0.13, 0],
            rot: [0, 0, 1.2],
        });
    }),
    ball: make((b) => {
        b.add(ball(0.12, 18), C.red);
        b.add(new TorusGeometry(0.117, 0.014, 6, 22), C.paper, {
            rot: [0.5, 0.3, 0],
        });
    }),
    paw: make((b) => b.add(ball(0.04, 10), FUR, { scale: [1, 3, 1] })),
});
export const buildBell = () =>
    make((b) => {
        b.box(0.16, 0.24, 0.05, C.cream, 0, -0.12, 0);
        b.add(ball(0.055, 12), C.pink, {
            pos: [0, 0.01, 0.035],
            scale: [1, 1, 0.5],
        });
    });

/* The street for running. It goes to the north, away from you, and ends in steps. */
const WALLS = [
    '#f4cf6a',
    '#86b6e0',
    '#f2a3c0',
    '#a3cf92',
    '#fff4e6',
    '#e8a07a',
];
const TRIMS = [
    '#8a5a9e',
    '#3f5f9e',
    '#ba4374',
    '#2f7a5c',
    '#3f8f95',
    '#8a4b3a',
];
const ROOF = ['#c9574b', '#b94a44'];

function house(b: Batch, side: -1 | 1, z: number, w: number, kind: number) {
    const wall = WALLS[kind % WALLS.length];
    const trim = TRIMS[kind % TRIMS.length];
    const high = 2.9 + (kind % 3) * 0.5;
    b.at(side * 5.5, 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, () => {
        const id = b.box(w, high + 2, 4, wall, 0, -2, -2);
        for (const back of [0, 1])
            for (let i = 0; i < 4; i++)
                b.box(
                    w + 0.5,
                    0.13,
                    0.85,
                    ROOF[i % 2],
                    0,
                    high + 0.05 + i * 0.4,
                    back ? -4.25 + i * 0.68 : 0.25 - i * 0.68,
                    { rot: [back ? -0.53 : 0.53, 0, 0], id },
                );
        b.box(1.1, 2, 0.1, trim, -w / 4, 0, 0.04);
        b.box(0.8, 1.7, 0.14, '#fff4e6', -w / 4, 0.1, 0.04);
        for (const [x, y] of [
            [w / 4, 1],
            ...(high > 3.3 ? [[-w / 4, 2.35]] : []),
        ]) {
            b.box(1.25, 1.05, 0.1, trim, x, y, 0.04);
            b.box(1.05, 0.85, 0.14, '#ffe3a0', x, y + 0.1, 0.04);
            b.box(0.07, 0.85, 0.17, trim, x, y + 0.1, 0.04);
            b.box(1.3, 0.16, 0.26, PLANK, x, y - 0.2, 0.14);
            for (let i = 0; i < 4; i++)
                b.blob(
                    0.13,
                    i % 2 ? C.leaf : [C.pink, C.sun, C.red][kind % 3],
                    x - 0.45 + i * 0.3,
                    y + 0.04,
                    0.2,
                );
        }
        for (let i = 0; i < 6; i++)
            b.box(
                0.25,
                0.05,
                0.7,
                i % 2 ? C.cream : trim,
                -w / 4 - 0.62 + i * 0.25,
                2.15,
                0.36,
                { rot: [0.4, 0, 0] },
            );
    });
}
function tree(b: Batch, x: number, z: number, s: number, fruit = false) {
    b.at(x, 0, z, 0, () => {
        b.cyl(0.13 * s, 0.2 * s, 2.3 * s, PLANK, 0, -0.3, 0, { sides: 8 });
        for (const [dx, dy, dz, r, color] of [
            [0, 2.9, 0, 1, C.leaf],
            [-0.7, 2.5, 0.3, 0.7, C.leafDark],
            [0.75, 2.45, 0.25, 0.7, C.leaf],
            [0.1, 2.3, 0.75, 0.55, C.leafDark],
        ] as const)
            b.blob(r * s, color, dx * s, dy * s, dz * s);
        if (fruit)
            for (const [dx, dy, dz] of [
                [-0.6, 2.1, 1],
                [0.1, 1.95, 1.3],
                [0.7, 2.05, 0.95],
                [-0.2, 2.6, 1.15],
                [0.4, 2.5, 1.2],
                [-1, 2.3, 0.85],
            ])
                b.blob(0.16 * s, C.sun, dx * s, dy * s, dz * s, {
                    scale: [0.85, 1.25, 0.85],
                    facets: 2,
                });
    });
}
export const buildPiece = (kind: number) =>
    make((b) => {
        const { long, flat, drop } = PIECE;
        b.box(9, 0.4, flat, '#cbb7c9', 0, -0.4, -flat / 2);
        const n = 6;
        const step = (long - flat) / n;
        for (let i = 0; i < n; i++) {
            const y = -((i + 0.5) * drop) / n;
            b.box(
                9,
                0.5,
                step,
                i % 2 ? '#d9c6d4' : '#c6b0c6',
                0,
                y - 0.5,
                -flat - (i + 0.5) * step,
            );
            b.box(8.7, 0.03, 0.14, '#fff4e6', 0, y, -flat - i * step - 0.07);
        }
        // Three lanes of stones
        for (const x of [-1.15, 1.15])
            for (let i = 0; i < 12; i++)
                b.box(0.12, 0.02, 1, '#efe0e6', x, 0, -1 - i * 2);
        for (const side of [-1, 1] as const) {
            b.box(0.3, 0.55, flat, STONE, side * 4.5, 0, -flat / 2);
            b.box(0.4, 0.1, flat, '#efe0e6', side * 4.5, 0.55, -flat / 2);
            b.box(
                0.3,
                1.9,
                long - flat,
                STONE,
                side * 4.5,
                -1.45,
                -(flat + long) / 2,
            );
            // The ground beside it
            b.box(
                26,
                0.6,
                long,
                '#8fc08a',
                side * 17.65,
                -0.75 - drop / 4,
                -long / 2,
            );
            house(
                b,
                side,
                -5.2 - (kind % 2),
                6.2,
                kind * 2 + (side > 0 ? 1 : 0),
            );
            house(b, side, -18.2, 5.4, kind * 2 + (side > 0 ? 4 : 3));
            tree(b, side * 6.3, -12.2, 0.95);
            tree(b, side * 6.6, -26.5, 1.15);
            for (let i = 0; i < 5; i++)
                b.blob(
                    0.3,
                    i % 2 ? C.leaf : C.leafDark,
                    side * 5.05,
                    0.25,
                    -10.7 - i * 0.75,
                );
            for (let i = 0; i < 5; i++)
                b.blob(
                    0.13,
                    [C.pink, C.sun, C.red][i % 3],
                    side * 4.95,
                    0.56,
                    -10.7 - i * 0.75,
                );
        }
    }, kind + 3);

/** The ropes over the road where the towels hang. */
export const buildRope = () =>
    make((b) => {
        for (const x of [-4.5, 4.5])
            b.cyl(0.07, 0.09, 3.1, PLANK, x, 0, 0, { sides: 8 });
        b.box(9, 0.035, 0.035, INK, 0, 2.86, 0);
        for (const lane of [-1, 0, 1])
            for (const x of [-0.8, 0.8])
                b.box(0.07, 0.2, 0.1, C.sun, lane * 2.3 + x, 2.72, 0);
    });
/** The cloth that lands on your head. */
export const buildShroud = () =>
    make((b) => {
        b.add(ball(0.42, 18), '#fff4e6', {
            pos: [0, 0.95, 0],
            scale: [1, 1.05, 1],
        });
        b.cyl(0.42, 0.56, 0.6, '#fff4e6', 0, 0.3, 0, { sides: 12 });
        for (let i = 0; i < 7; i++)
            b.box(
                0.05,
                0.45,
                0.05,
                C.pink,
                Math.sin(i * 0.9) * 0.53,
                0.32,
                Math.cos(i * 0.9) * 0.53,
            );
    });

/** Something in the middle, so there are two ways. */
function middle(b: Batch) {
    b.box(1.5, 0.75, 8.5, STONE, 0, 0, 4.1);
    b.box(1.65, 0.1, 8.65, '#efe0e6', 0, 0.75, 4.1);
    for (let i = 0; i < 8; i++) {
        b.blob(
            0.52,
            i % 2 ? C.leaf : C.leafDark,
            i % 2 ? 0.2 : -0.2,
            1.05,
            0.5 + i * 1.02,
        );
        b.blob(
            0.14,
            [C.pink, C.sun, C.red][i % 3],
            i % 2 ? -0.3 : 0.35,
            1.42,
            0.7 + i * 1.02,
        );
    }
}
export const buildForks = () => ({
    F1: make((b) => {
        middle(b);
        // A well on the left
        b.cyl(0.95, 1, 0.85, STONE, -3.55, 0, 0.6, { sides: 16 });
        b.cyl(0.76, 0.76, 0.04, '#4b7fa8', -3.55, 0.83, 0.6, { sides: 16 });
        for (const x of [-4.4, -2.7])
            b.box(0.13, 2.2, 0.13, PLANK, x, 0.4, 0.6);
        for (const side of [-1, 1])
            b.box(2.5, 0.12, 1.05, ROOF[0], -3.55, 2.65, 0.6 + side * 0.42, {
                rot: [side * 0.6, 0, 0],
            });
        b.cyl(0.07, 0.07, 1.7, PLANK, -2.7, 2.03, 0.6, {
            rot: [0, 0, Math.PI / 2],
            sides: 8,
        });
        b.cyl(0.19, 0.15, 0.32, C.blue, -3.55, 1.3, 0.6);
        b.box(0.03, 0.5, 0.03, INK, -3.55, 1.6, 0.6);
        // A washing line over the right way
        for (const x of [0.95, 4.35])
            b.cyl(0.07, 0.09, 2.95, PLANK, x, 0, 0.3, { sides: 8 });
        for (const z of [0.3, 1.5]) {
            if (z > 1)
                for (const x of [0.95, 4.35])
                    b.cyl(0.07, 0.09, 2.95, PLANK, x, 0, z, { sides: 8 });
            b.box(3.4, 0.035, 0.035, INK, 2.65, 2.82, z);
            // Shirts, trousers and socks
            for (const [i, x] of [1.45, 2.35, 3.2, 3.95].entries()) {
                const color = [C.pink, C.sun, C.blue, '#fffaf7'][
                    (i + Math.round(z)) % 4
                ];
                if (i % 2 === 0) {
                    b.box(0.5, 0.72, 0.06, color, x, 2.08, z);
                    for (const s of [-1, 1])
                        b.box(0.28, 0.24, 0.06, color, x + s * 0.34, 2.5, z, {
                            rot: [0, 0, s * -0.5],
                        });
                } else
                    for (const s of [-1, 1])
                        b.box(0.2, 0.85, 0.06, color, x + s * 0.13, 1.95, z);
            }
        }
    }),
    F2: make((b) => {
        middle(b);
        // Steps and a mango tree on the left, a smooth way with a bicycle on the right
        tree(b, -4.9, -0.5, 1.25, true);
        for (let i = 0; i < 7; i++)
            b.cyl(0.05, 0.05, 1, C.sun, -4.1, -0.15 - i * 0.22, 1 - i, {
                sides: 8,
            });
        b.box(0.09, 0.09, 7.2, C.sun, -4.1, 0.15, -2.1, {
            rot: [-0.245, 0, 0],
        });
        for (let i = 0; i < 5; i++) {
            b.box(
                3.3,
                0.16,
                0.6,
                i % 2 ? '#fff4e6' : C.clay,
                -2.45,
                0.02 - i * 0.2,
                1.3 - i * 1,
            );
        }
        b.box(3.5, 0.1, 9.2, '#a98fa8', 2.6, -0.28, -2.6, {
            rot: [-0.245, 0, 0],
        });
        b.at(4, 0.1, 1.9, 1.2, () => {
            for (const x of [-0.5, 0.5])
                b.add(new TorusGeometry(0.34, 0.045, 8, 22), INK, {
                    pos: [x, 0.36, 0],
                });
            b.tube(
                [
                    [-0.5, 0.36, 0],
                    [-0.15, 0.8, 0],
                    [0.35, 0.8, 0],
                    [0.5, 0.36, 0],
                ],
                0.04,
                C.teal,
            );
            b.tube(
                [
                    [-0.15, 0.8, 0],
                    [0, 0.36, 0],
                    [0.35, 0.8, 0],
                ],
                0.035,
                C.teal,
            );
            b.box(0.26, 0.07, 0.14, INK, -0.18, 0.9, 0);
            b.box(0.06, 0.06, 0.5, INK, 0.33, 1, 0);
            b.box(0.3, 0.22, 0.36, PLANK, 0.56, 0.8, 0);
        });
    }),
    F3: make((b) => {
        middle(b);
        // A gate over the left way
        for (const x of [-4.15, -0.95]) {
            b.box(0.42, 2.7, 0.42, C.pink, x, 0, 0.3);
            b.add(ball(0.26, 14), C.sun, { pos: [x, 2.95, 0.3] });
        }
        b.box(3.5, 0.3, 0.3, C.pink, -2.55, 2.45, 0.3);
        for (const side of [-1, 1])
            b.at(-2.55 + side * 1.4, 0, 0.3, side * 1.15, () => {
                for (let i = 0; i < 4; i++)
                    b.box(
                        0.08,
                        1.9,
                        0.06,
                        '#5b4a78',
                        -side * (0.15 + i * 0.32),
                        0.15,
                        0,
                    );
                for (const y of [0.35, 1.6])
                    b.box(1.3, 0.09, 0.07, '#5b4a78', -side * 0.62, y, 0);
            });
        // A long high wall on the right
        b.box(0.5, 2.3, 15, '#e0936e', 4.45, 0, 1);
        b.box(0.66, 0.14, 15.1, C.cream, 4.45, 2.3, 1);
        for (let row = 0; row < 5; row++)
            for (let i = 0; i < 9; i++)
                b.box(
                    0.05,
                    0.26,
                    0.9,
                    i % 2 ? '#c9744f' : '#eeb08c',
                    4.19,
                    0.22 + row * 0.42,
                    -5.4 + i * 1.6 + (row % 2) * 0.8,
                );
    }),
    /** Where a wrong way ends: planks and a bed of flowers. */
    dead: make((b) => {
        for (let i = 0; i < 4; i++)
            b.box(
                3.3,
                0.32,
                0.1,
                i % 2 ? '#d98f5a' : PLANK,
                0,
                0.3 + i * 0.42,
                0,
            );
        for (const x of [-1.5, 1.5]) b.box(0.16, 2.1, 0.16, PLANK, x, 0, -0.1);
        for (let i = 0; i < 7; i++) {
            b.blob(0.3, C.leaf, -1.4 + i * 0.47, 0.2, 0.35);
            b.blob(
                0.13,
                [C.pink, C.sun, C.red][i % 3],
                -1.4 + i * 0.47,
                0.5,
                0.42,
            );
        }
    }),
});
