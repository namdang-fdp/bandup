import { TorusGeometry } from 'three';
import { newId } from '../engine/batch';
import { C } from '../engine/palette';
import type { Circle, Use } from '../engine/walk';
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

/** Flowers will hang here. High enough for the camera, like the balconies. */
export function trellis({ w, d }: { w: number; d: number }): Part {
    const posts = [-1, 1].flatMap((a) =>
        [-1, 1].map((b): Circle => [(a * w) / 2, (b * d) / 2, 0.07]),
    );
    return {
        draw({ inked }) {
            for (const [x, z, r] of posts) inked.cyl(r, r, 3, C.wood, x, 0, z);
            inked.box(w, 0.2, d, C.blush, 0, 3, 0);
        },
        boxes: [[-w / 2, w / 2, -d / 2, d / 2, 3.2, 3]],
        circles: posts,
    };
}

/** Whatever opens tomorrow. */
export function tarp(): Part {
    return {
        draw({ inked, sign }) {
            inked.box(2.1, 1.8, 1.2, C.blue, 0, 0, 0);
            sign('mai mở nha', 1.2, 0.36, 0, 0.9, 0.62, { background: C.sun });
        },
        boxes: [[-1.05, 1.05, -0.6, 0.6, 1.8]],
    };
}

export function laundry({ w }: { w: number }): Part {
    return {
        draw({ inked }) {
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
            [C.paper, C.blush, C.sun].forEach((color, i) =>
                inked.box(0.45, 0.45, 0.03, color, (i - 1) * 0.55, y - 0.5, 0),
            );
        },
    };
}

export function bike(): Part {
    const wheels = [-0.45, 0.45];
    return {
        draw({ inked }) {
            for (const x of wheels)
                inked.add(new TorusGeometry(0.32, 0.035, 6, 24), C.ink, {
                    pos: [x, 0.36, 0],
                });
            const id = newId();
            inked.tube(
                [
                    [-0.45, 0.36, 0],
                    [-0.18, 0.8, 0],
                    [0.32, 0.8, 0],
                    [0.45, 0.36, 0],
                ],
                0.035,
                C.sun,
                { id },
            );
            inked.box(0.24, 0.07, 0.13, C.wood, -0.2, 0.86, 0);
            inked.box(0.05, 0.05, 0.46, C.ink, 0.32, 0.98, 0);
        },
        circles: [...wheels, 0].map((x): Circle => [x, 0, 0.25]),
    };
}

export function well({ r }: { r: number }): Part {
    return {
        draw({ inked, ticks }) {
            inked.cyl(r, r, 0.7, C.pave, 0, 0, 0, { sides: 20 });
            ticks.cyl(r * 0.78, r * 0.78, 0.01, C.ink, 0, 0.7, 0, {
                sides: 20,
            });
            for (const side of [-1, 1])
                inked.cyl(0.06, 0.06, 1.7, C.wood, side * (r - 0.08), 0, 0);
            inked.box(r * 2, 0.1, 0.1, C.wood, 0, 1.7, 0);
        },
        circles: [[0, 0, r]],
    };
}

/** Its leaves start above the camera. */
export function tree({ r }: { r: number }): Part {
    return {
        draw({ inked }) {
            inked.cyl(r * 0.6, r, 3.4, C.wood, 0, 0, 0, { sides: 9 });
            for (const [x, y, z, size, color] of [
                [0, 4.6, 0, 1.4, C.leaf],
                [1.1, 4.1, 0.5, 0.95, C.leafDark],
                [-1, 4.2, -0.2, 0.9, C.leaf],
                [0.2, 4, 1.1, 0.8, C.leafDark],
                [0.4, 5.6, -0.3, 0.9, C.leaf],
                [-0.7, 5.2, 0.5, 0.7, C.leafDark],
            ] as const)
                inked.blob(size, color, x, y, z);
        },
        circles: [[0, 0, r]],
    };
}
