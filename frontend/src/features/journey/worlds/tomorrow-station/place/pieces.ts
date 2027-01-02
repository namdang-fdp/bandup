/** Things only this town has. Each has its front to the south, where the camera is. */
import { CircleGeometry, TorusGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { C, createDraw } from '@/features/town/kit/draw';
import { LOOK } from '@/features/town/kit/houses';
import { ball } from '../../../street/engine/models';
import { drawn, own } from '../../../street/data/parts';

export const CREAM = '#fff4e6';
export const INK = '#351d2d';
export const BREAD = '#e0a355';
export const STONE = '#e9dcea';

/** What hangs over each shop, so nobody has to read it: a loaf, a cup, a book. */
export type Emblem = 'loaf' | 'cup' | 'book';
export function drawEmblem(
    { inked, ticks }: Pick<World, 'inked' | 'ticks'>,
    kind: Emblem,
    y = 0,
) {
    const id = newId();
    if (kind === 'loaf') {
        inked.add(ball(0.5, 18), BREAD, {
            pos: [0, y, 0],
            scale: [1.5, 0.72, 0.4],
            id,
        });
        for (const x of [-0.36, 0, 0.36])
            ticks.box(0.07, 0.42, 0.02, '#8a5230', x, y - 0.2, 0.2, {
                rot: [0, 0, -0.5],
            });
    }
    if (kind === 'cup') {
        inked.cyl(0.42, 0.3, 0.58, C.teal, 0, y - 0.3, 0, { id });
        inked.add(new TorusGeometry(0.19, 0.055, 6, 16), C.teal, {
            pos: [0.48, y, 0],
        });
        inked.cyl(0.37, 0.37, 0.03, '#6b3f2a', 0, y + 0.27, 0);
        inked.box(1.1, 0.06, 0.4, CREAM, 0, y - 0.38, 0);
    }
    if (kind === 'book')
        for (const side of [-1, 1]) {
            inked.box(0.52, 0.66, 0.07, C.pink, side * 0.27, y - 0.33, 0, {
                rot: [0, side * -0.28, 0],
            });
            inked.box(0.46, 0.58, 0.05, CREAM, side * 0.25, y - 0.29, 0.07, {
                rot: [0, side * -0.28, 0],
            });
            for (let i = 0; i < 4; i++)
                ticks.box(
                    0.3,
                    0.025,
                    0.01,
                    INK,
                    side * 0.25,
                    y - 0.15 + i * 0.1,
                    0.105,
                    { rot: [0, side * -0.28, 0] },
                );
        }
}

/** The pole with the loudspeakers, in the middle of the square. */
export const speaker = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(0.42, 0.5, 0.18, STONE, 0, 0, 0);
            inked.cyl(0.07, 0.1, 3.3, C.teal, 0, 0.1, 0);
            for (const [turn, y] of [
                [-0.7, 2.9],
                [0.9, 2.7],
                [Math.PI, 2.9],
            ])
                inked.at(0, y, 0, turn, () => {
                    inked.cyl(0.36, 0.1, 0.5, C.pink, 0, -0.25, 0.42, {
                        rot: [Math.PI / 2, 0, 0],
                    });
                    inked.cyl(0.3, 0.3, 0.02, INK, 0, -0.01, 0.68, {
                        rot: [Math.PI / 2, 0, 0],
                    });
                    inked.box(0.12, 0.12, 0.2, INK, 0, -0.06, 0.1);
                });
            inked.box(0.42, 0.5, 0.2, CREAM, 0, 1, 0.12);
            inked.cyl(0.07, 0.07, 0.05, C.red, 0, 1.15, 0.22, {
                rot: [Math.PI / 2, 0, 0],
            });
        },
        circles: [[0, 0, 0.45]],
    });

/** Two legs, and a face as wide as a table. The hands are drawn by the chapter. */
export const CLOCK = { y: 2.15, r: 0.82, deep: 0.24 };
export const clockTower = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, ticks }) {
            inked.cyl(1.05, 1.15, 0.22, STONE, 0, 0, 0, { sides: 8 });
            inked.cyl(0.85, 0.95, 0.16, CREAM, 0, 0.22, 0, { sides: 8 });
            inked.box(0.42, 1.2, 0.34, C.teal, 0, 0.3, 0);
            const turned = { rot: [Math.PI / 2, 0, 0] as const, sides: 28 };
            inked.cyl(
                CLOCK.r + 0.14,
                CLOCK.r + 0.14,
                0.4,
                C.pink,
                0,
                CLOCK.y - 0.2,
                0,
                turned,
            );
            inked.cyl(
                CLOCK.r,
                CLOCK.r,
                0.04,
                CREAM,
                0,
                CLOCK.y - 0.02,
                0.2,
                turned,
            );
            for (let i = 0; i < 12; i++) {
                const a = (i * Math.PI) / 6;
                ticks.box(
                    i % 3 ? 0.035 : 0.06,
                    i % 3 ? 0.09 : 0.16,
                    0.01,
                    INK,
                    Math.sin(a) * 0.68,
                    CLOCK.y + Math.cos(a) * 0.68 - (i % 3 ? 0.045 : 0.08),
                    CLOCK.deep - 0.01,
                    { rot: [0, 0, -a] },
                );
            }
            inked.cyl(0.1, 0.2, 0.28, C.sun, 0, CLOCK.y + 0.94, 0);
            inked.add(ball(0.12, 10), C.sun, { pos: [0, CLOCK.y + 1.28, 0] });
        },
        circles: [[0, 0, 1.1]],
    });

/** A roof on posts, a bench, and the board with the times. */
export const busStop = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, glow }) {
            for (const px of [-1.5, 1.5])
                inked.cyl(0.05, 0.05, 2.3, C.teal, px, 0, 0.3, { sides: 8 });
            inked.box(3.5, 0.1, 1.2, C.teal, 0, 2.3, 0, { rot: [0.08, 0, 0] });
            inked.box(2, 0.1, 0.4, C.wood, -0.3, 0.42, 0.12);
            for (const px of [-1.1, 0.5])
                inked.box(0.12, 0.42, 0.3, C.wood, px, 0, 0.12);
            glow.box(1, 0.3, 0.06, C.sun, 0.9, 2.42, 0.62);
        },
        boxes: [[-1.4, 0.8, -0.1, 0.34, 0.45]],
        circles: [
            [-1.5, 0.3, 0.08],
            [1.5, 0.3, 0.08],
        ],
    });

/** The school: a long wall with a gate in it, and the house behind. */
export const gatePost = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.box(0.5, 2.3, 0.5, C.butter, 0, 0, 0);
            inked.box(0.66, 0.16, 0.66, CREAM, 0, 2.3, 0);
            inked.add(ball(0.2, 12), C.sun, { pos: [0, 2.62, 0] });
        },
        boxes: [[-0.25, 0.25, -0.25, 0.25, 2.3]],
    });
export const gateArch = (x: number, z: number, w: number): Placed =>
    drawn(
        ({ inked, sign }) => {
            inked.box(w, 0.62, 0.16, C.teal, 0, 2.5, 0);
            sign('TRƯỜNG HỌC', w * 0.8, 0.42, 0, 2.81, 0.1, {
                background: C.teal,
                color: CREAM,
            });
        },
        [x, z],
    );

/** A stall of the market, with a cloth over it. */
export const marketStall = (
    x: number,
    z: number,
    color: string,
    goods: 'fruit' | 'flowers' | 'coffee' | 'pots',
    seed = 1,
): Placed =>
    own(
        [x, z],
        {
            draw(world) {
                const { inked, random } = world;
                inked.box(2.2, 0.72, 0.9, C.wood, 0, 0, 0);
                inked.box(2.3, 0.07, 1, C.cream, 0, 0.72, 0);
                for (const px of [-1.1, 1.1])
                    for (const pz of [-0.5, 0.6])
                        inked.cyl(0.04, 0.04, 2, C.wood, px, 0, pz, {
                            sides: 6,
                        });
                for (let i = 0; i < 6; i++)
                    inked.box(
                        0.42,
                        0.05,
                        1.5,
                        i % 2 ? color : CREAM,
                        (i - 2.5) * 0.42,
                        2,
                        0.1,
                        { rot: [0.16, 0, 0] },
                    );
                const { plant } = createDraw(world, LOOK);
                for (let i = 0; i < 9; i++) {
                    const px = ((i % 5) - 2) * 0.4 + random(-0.05, 0.05);
                    const pz = i > 4 ? 0.22 : -0.18;
                    if (goods === 'fruit')
                        inked.add(
                            ball(0.12, 10),
                            [C.red, C.sun, C.leaf][i % 3],
                            {
                                pos: [px, 0.9, pz],
                            },
                        );
                    if (goods === 'flowers' && i < 5)
                        plant(px, 0.76, 0, 0.8, [C.pink, C.sun, C.red][i % 3]);
                    if (goods === 'pots')
                        inked.cyl(
                            0.13,
                            0.09,
                            0.2,
                            [C.teal, C.clay, CREAM][i % 3],
                            px,
                            0.79,
                            pz,
                        );
                    if (goods === 'coffee' && i < 4)
                        inked.cyl(0.07, 0.055, 0.15, CREAM, px, 0.79, 0.25);
                }
                if (goods === 'coffee') {
                    // As big as a child: you find it from far away.
                    inked.cyl(0.42, 0.3, 0.7, CREAM, 0, 2.3, 0.1);
                    inked.cyl(0.36, 0.36, 0.04, '#6b3f2a', 0, 2.99, 0.1);
                    inked.box(0.5, 0.5, 0.4, C.steel, -0.6, 0.79, -0.15);
                }
            },
            boxes: [[-1.12, 1.12, -0.48, 0.5, 1.9]],
        },
        seed,
    );

/** Long and low, striped: nobody goes further here. */
export const barrier = (x0: number, x1: number, z: number): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            const n = Math.round(w / 0.5);
            for (let i = 0; i < n; i++)
                inked.box(
                    w / n,
                    0.22,
                    0.08,
                    i % 2 ? CREAM : C.red,
                    ((i + 0.5) * w) / n - w / 2,
                    0.55,
                    0,
                );
            for (const s of [-1, 1])
                inked.box(0.1, 0.85, 0.4, C.wood, s * (w / 2 - 0.2), 0, 0);
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.15, 0.15, 1]],
    });

/** A flat round thing with a colour, like a flower bed. */
export const bed = (x: number, z: number, r: number, seed = 1): Placed =>
    own(
        [x, z],
        {
            draw(world) {
                const { inked, random } = world;
                inked.cyl(r, r + 0.06, 0.24, STONE, 0, 0, 0, { sides: 16 });
                inked.cyl(r - 0.14, r - 0.14, 0.05, '#6d9a78', 0, 0.23, 0);
                for (let i = 0; i < 9; i++) {
                    const a = i * 2.4;
                    const far = (r - 0.3) * Math.sqrt((i + 0.5) / 9);
                    inked.blob(
                        random(0.13, 0.19),
                        [C.pink, C.sun, C.leaf, C.red][i % 4],
                        Math.sin(a) * far,
                        0.4,
                        Math.cos(a) * far,
                        { facets: 1 },
                    );
                }
            },
            circles: [[0, 0, r]],
        },
        seed,
    );

/** Hopscotch and white lines, only painted. */
export const crossing = (x: number, z0: number, z1: number): Placed =>
    drawn(({ ticks }) => {
        for (let z = z0 + 0.25; z < z1; z += 0.62)
            ticks.box(2.2, 0.005, 0.32, CREAM, x, 0.006, z);
    });

/** The hill behind the town, and the tower with its round eye. */
export const hill = (x: number, z: number): Placed =>
    drawn(
        ({ inked, glow }) => {
            inked.add(ball(13, 28), '#8fb98a', {
                pos: [0, -3, 0],
                scale: [1.5, 0.8, 0.8],
            });
            inked.cyl(1.2, 1.9, 7, C.pink, 0, 6, 0);
            inked.cyl(2, 1.6, 1.6, CREAM, 0, 13, 0);
            glow.add(new CircleGeometry(0.7, 20), C.sun, {
                pos: [0, 13.9, 2.05],
            });
            inked.cyl(0.05, 0.14, 4.6, C.red, 0, 14.6, 0);
            for (const y of [15.8, 16.9])
                inked.add(new TorusGeometry(0.6, 0.06, 6, 18), C.red, {
                    pos: [0, y, 0],
                    rot: [Math.PI / 2, 0, 0],
                });
        },
        [x, z],
    );
