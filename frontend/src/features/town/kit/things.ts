import { BoxGeometry, TorusGeometry } from 'three';
import { newId } from '../engine/batch';
import type { Mood } from '../engine/sky';
import type { Circle, Use } from '../engine/walk';
import { C, createDraw } from './draw';
import { LOOK } from './houses';
import type { Part } from '.';

const TOP = 0.42;
const STOOL = 0.4;

export function table({ seats }: { seats: number }): Part {
    const stools = Array.from({ length: seats }, (_, i): Use => {
        const a = (i * 2 * Math.PI) / seats;
        return {
            kind: 'seat',
            height: STOOL,
            x: Math.sin(a) * 0.75,
            z: Math.cos(a) * 0.75,
            face: a + Math.PI,
        };
    });
    return {
        draw({ inked }) {
            inked.cyl(TOP, TOP, 0.06, C.cream, 0, 0.68, 0, { sides: 18 });
            inked.cyl(0.05, 0.05, 0.68, C.wood, 0, 0, 0);
            for (const { x, z } of stools)
                inked.cyl(0.17, 0.2, STOOL, C.pink, x, 0, z, { sides: 8 });
            // Somebody's coffee, and somebody's tea
            inked.cyl(0.07, 0.055, 0.17, C.wood, -0.14, 0.74, 0.08, {
                sides: 8,
            });
            inked.cyl(0.07, 0.055, 0.17, C.sun, 0.16, 0.74, -0.06, {
                sides: 8,
            });
        },
        circles: [
            [0, 0, TOP],
            ...stools.map(({ x, z }): Circle => [x, z, 0.2]),
        ],
        uses: stools,
    };
}

export function bench(): Part {
    return {
        draw({ inked }) {
            inked.box(1.4, 0.1, 0.4, C.pave, 0, 0.35, 0);
            for (const x of [-0.5, 0.5])
                inked.box(0.16, 0.35, 0.34, C.pave, x, 0, 0);
        },
        boxes: [[-0.7, 0.7, -0.2, 0.2, 0.45]],
        uses: [-0.35, 0.35].map((x) => ({
            kind: 'seat',
            height: 0.45,
            x,
            z: 0,
            face: 0,
        })),
    };
}

const RIM = 0.2;
/** Bougainvillea on a wooden frame. High enough for the camera, like the balconies. */
export function trellis({ w, d }: { w: number; d: number }): Part {
    const posts = [-1, 1].flatMap((a) =>
        [-1, 1].map((b): Circle => [(a * w) / 2, (b * d) / 2, 0.07]),
    );
    return {
        draw(world) {
            const { inked, random } = world;
            const { pick } = createDraw(world, LOOK);
            for (const [x, z, r] of posts) inked.cyl(r, r, 3, C.wood, x, 0, z);
            for (const side of [-1, 1])
                inked.box(w + 0.3, 0.1, 0.09, C.wood, 0, 2.97, (side * d) / 2);
            for (let i = 0; i < 7; i++)
                inked.box(
                    0.07,
                    0.09,
                    d + 0.3,
                    C.wood,
                    (i / 6 - 0.5) * w,
                    3.04,
                    0,
                );

            // One id for each shade, so ink runs around the flowers and not over them.
            const shades = [C.pink, C.rose, C.leaf, C.leafDark].map(
                (color) => ({ color, id: newId() }),
            );
            const clump = (r: number, x: number, y: number, z: number) => {
                const { color, id } = pick(shades);
                inked.blob(r, color, x, y, z, {
                    scale: [1.2, 0.7, 1.1],
                    facets: r > 0.25 ? 1 : 0,
                    id,
                });
            };
            for (let i = 0; i < 38; i++)
                clump(
                    random(0.18, 0.34),
                    random(-0.5, 0.5) * w,
                    random(3.18, 3.34),
                    random(-0.5, 0.5) * d,
                );
            // Over the long edges, where you see it from afar
            for (let i = 0; i < 16; i++)
                clump(
                    random(0.1, 0.18),
                    random(-0.5, 0.5) * w,
                    random(3.08, 3.2),
                    (i % 2 ? 0.5 : -0.5) * d + random(-0.1, 0.1),
                );
        },
        // As far as the flowers hang over
        boxes: [[-w / 2 - RIM, w / 2 + RIM, -d / 2 - RIM, d / 2 + RIM, 3.5, 3]],
        circles: posts,
    };
}

/** Whatever opens tomorrow, under a sheet tied down with rope. */
export function tarp(): Part {
    return {
        draw({ inked, sign }) {
            const id = newId();
            inked.blob(0.75, C.blue, -0.15, 0.4, 0, {
                scale: [1, 0.98, 0.6],
                id,
            });
            inked.blob(0.55, C.blue, 0.4, 0.32, 0, {
                scale: [0.9, 0.9, 0.75],
                id,
            });
            for (const x of [-0.5, 0, 0.45]) {
                const top = 1.2 - Math.abs(x + 0.1) * 0.45;
                inked.tube(
                    [
                        [x, 0, 0.53],
                        [x + 0.02, top * 0.62, 0.42],
                        [x + 0.02, top, 0],
                        [x, top * 0.62, -0.42],
                        [x, 0, -0.53],
                    ],
                    0.018,
                    C.cream,
                );
            }
            for (const [x, z] of [
                [-0.9, 0.43],
                [0.9, 0.43],
                [0.9, -0.43],
            ]) {
                inked.box(0.28, 0.04, 0.28, C.clay, x, 0, z);
                inked.cyl(0.03, 0.1, 0.4, C.clay, x, 0.04, z, { sides: 10 });
                inked.cyl(0.056, 0.074, 0.1, C.paper, x, 0.19, z, {
                    sides: 10,
                });
            }
            for (const x of [-0.42, 0.42])
                inked.box(0.06, 0.85, 0.06, C.wood, x, 0, 0.54);
            inked.box(1.1, 0.42, 0.05, C.sun, 0, 0.45, 0.57);
            sign('mai mở nha', 1.02, 0.36, 0, 0.66, 0.605, {
                background: C.sun,
            });
        },
        boxes: [[-1.05, 1.05, -0.6, 0.6, 1.3]],
    };
}

export function laundry({ w }: { w: number }): Part {
    return {
        draw(world) {
            const { inked } = world;
            const { pick } = createDraw(world, LOOK);
            // The camera looks over it, and the washing ends above your head.
            const y = 1.95;
            inked.tube(
                [
                    [-w / 2, y, 0],
                    [0, y - 0.08, 0],
                    [w / 2, y, 0],
                ],
                0.015,
                C.ink,
            );
            const wash = [C.paper, C.blush, C.sun, C.sky, C.red, C.sage];
            for (const x of [-0.58, 0, 0.58]) {
                const id = newId();
                const color = pick(wash);
                if (world.random() > 0.4) {
                    // A shirt, by its hem
                    inked.box(0.3, 0.45, 0.03, color, x, y - 0.51, 0, { id });
                    for (const side of [-1, 1])
                        inked.box(
                            0.15,
                            0.16,
                            0.03,
                            color,
                            x + side * 0.19,
                            y - 0.27,
                            0,
                            { rot: [0, 0, side * 0.5], id },
                        );
                } else inked.box(0.42, 0.42, 0.03, color, x, y - 0.48, 0);
                for (const side of [-1, 1])
                    inked.box(
                        0.025,
                        0.08,
                        0.04,
                        C.wood,
                        x + side * 0.11,
                        y - 0.1,
                        0,
                    );
            }
        },
    };
}

export function bike(): Part {
    const wheels = [-0.45, 0.45];
    return {
        draw(world) {
            const { inked, ticks } = world;
            for (const x of wheels) {
                inked.add(new TorusGeometry(0.32, 0.03, 6, 24), C.ink, {
                    pos: [x, 0.36, 0],
                });
                for (let i = 0; i < 3; i++)
                    ticks.add(new BoxGeometry(0.012, 0.6, 0.012), C.ink, {
                        pos: [x, 0.36, 0],
                        rot: [0, 0, (i * Math.PI) / 3],
                    });
            }
            const [back, front] = [
                [-0.45, 0.36, 0],
                [0.45, 0.36, 0],
            ] as const;
            const [pedals, saddle, stem] = [
                [-0.02, 0.33, 0],
                [-0.2, 0.86, 0],
                [0.32, 0.84, 0],
            ] as const;
            const id = newId();
            for (const bar of [
                [back, saddle],
                [back, pedals],
                [pedals, saddle],
                [pedals, stem],
                [saddle, stem],
                [front, [0.29, 1, 0]],
            ] as const)
                inked.tube([...bar], 0.028, C.sun, { id });
            inked.box(0.24, 0.07, 0.13, C.wood, -0.2, 0.86, 0);
            inked.box(0.05, 0.05, 0.46, C.ink, 0.29, 0.99, 0);
            inked.box(0.26, 0.22, 0.3, C.wood, 0.53, 0.78, 0);
            for (const [x, z, color] of [
                [0.48, 0.06, C.pink],
                [0.58, -0.07, C.paper],
                [0.56, 0.09, C.sun],
            ] as const)
                inked.blob(0.1, color, x, 1.05, z, { facets: 1 });
        },
        circles: [...wheels, 0].map((x): Circle => [x, 0, 0.25]),
    };
}

export function well({ r }: { r: number }): Part {
    return {
        draw({ inked, ticks }) {
            inked.cyl(r - 0.05, r - 0.05, 0.62, C.pave, 0, 0, 0, { sides: 20 });
            // Stones, laid like bricks
            for (let row = 0; row < 3; row++)
                for (let i = 0; i < 12; i++) {
                    const a = ((i + (row % 2) / 2) * Math.PI) / 6;
                    ticks.box(
                        0.02,
                        0.18,
                        0.02,
                        C.ink,
                        Math.sin(a) * (r - 0.05),
                        0.02 + row * 0.2,
                        Math.cos(a) * (r - 0.05),
                    );
                }
            inked.cyl(r, r, 0.1, C.cream, 0, 0.62, 0, { sides: 20 });
            ticks.cyl(r * 0.78, r * 0.78, 0.01, C.ink, 0, 0.72, 0, {
                sides: 20,
            });
            for (const side of [-1, 1]) {
                inked.cyl(0.06, 0.06, 1.6, C.wood, side * (r - 0.08), 0, 0);
                inked.box(r * 2.1, 0.05, 0.5, C.clay, 0, 1.68, side * 0.2, {
                    rot: [side * 0.55, 0, 0],
                });
            }
            inked.cyl(0.05, 0.05, r * 1.8, C.wood, 0, 1.3 - r * 0.9, 0, {
                rot: [0, 0, Math.PI / 2],
            });
            inked.box(0.02, 0.42, 0.02, C.ink, 0.1, 0.95, 0);
            inked.cyl(0.14, 0.1, 0.2, C.steel, 0.1, 0.76, 0, { sides: 10 });
        },
        circles: [[0, 0, r]],
        uses: [{ kind: 'sound', name: 'well', x: 0, z: 0, face: 0 }],
    };
}

/** Its leaves start above the camera. */
export function tree({ r }: { r: number }): Part {
    return {
        draw({ inked }) {
            inked.cyl(r + 0.22, r + 0.27, 0.14, C.cream, 0, 0, 0, { sides: 9 });
            inked.cyl(r * 0.6, r, 3.4, C.wood, 0, 0, 0, { sides: 9 });
            for (const [x, y, z, size, color] of [
                [0, 4.6, 0, 1.4, C.leaf],
                [1.1, 4.1, 0.5, 0.95, C.leafDark],
                [-1, 4.2, -0.2, 0.9, C.leaf],
                [0.2, 4, 1.1, 0.8, C.leafDark],
                [0.4, 5.6, -0.3, 0.9, C.leaf],
                [-0.7, 5.2, 0.5, 0.7, C.leafDark],
            ] as const)
                inked.blob(size, color, x, y, z, { facets: 3 });
        },
        circles: [[0, 0, r]],
    };
}

/** Where the cat may sleep, on top of something solid: it moves with the time of day, and what is in your way must not. */
export function nap({ mood, height }: { mood: Mood; height: number }): Part {
    return {
        draw() {},
        uses: [{ kind: 'nap', mood, height, x: 0, z: 0, face: 0 }],
    };
}
