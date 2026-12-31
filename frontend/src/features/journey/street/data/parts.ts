/** The pieces only this street has. Each has its front to the south, where the camera is. */
import {
    CircleGeometry,
    ConeGeometry,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { newId } from '@/features/town/engine/batch';
import type { Box, Circle } from '@/features/town/engine/walk';
import type { World } from '@/features/town/engine/world';
import type { Part, Placed } from '@/features/town/kit';
import { C, createDraw } from '@/features/town/kit/draw';
import { LOOK } from '@/features/town/kit/houses';

const LAMP = '#ffd98a';
const PLUM = '#7d5a86';
const TILE = '#c9645a';
const CARD = '#d9a066';

const own = (at: Placed['at'], part: Part, seed = 1): Placed => ({
    piece: 'own',
    at,
    seed,
    options: part,
});
const drawn = (draw: Part['draw'], at: Placed['at'] = [0, 0], seed = 1) =>
    own(at, { draw }, seed);

type Spots = readonly [x0: number, x1: number, z0: number, z1: number];
const middle = ([x0, x1, z0, z1]: Spots) =>
    [(x0 + x1) / 2, (z0 + z1) / 2] as const;
const around = ([x0, x1, z0, z1]: Spots, h: number, y?: number): Box => [
    (x0 - x1) / 2,
    (x1 - x0) / 2,
    (z0 - z1) / 2,
    (z1 - z0) / 2,
    h,
    y,
];

/** Stands in the way without being seen: something else is drawn there. */
export const solid = (...spots: [...Spots, h: number]): Placed => {
    const [x0, x1, z0, z1, h] = spots;
    const area: Spots = [x0, x1, z0, z1];
    return own(middle(area), { draw: () => {}, boxes: [around(area, h)] });
};
export const round = (x: number, z: number, r: number): Placed =>
    own([x, z], { draw: () => {}, circles: [[0, 0, r]] });

function wall(area: Spots, h: number, color: string): Placed {
    const [w, d] = [area[1] - area[0], area[3] - area[2]];
    return own(
        middle(area),
        {
            draw({ inked, ticks, random }) {
                inked.box(w, h, d, color, 0, 0, 0);
                inked.box(w + 0.1, 0.1, d + 0.1, C.cream, 0, h, 0);
                for (let i = 0; i < w * 1.5; i++)
                    ticks.box(
                        random(0.12, 0.26),
                        0.02,
                        0.01,
                        C.ink,
                        random(-0.45, 0.4) * w,
                        random(0.2, h - 0.15),
                        d / 2 + 0.01,
                    );
            },
            boxes: [around(area, h)],
        },
        Math.round(area[0] * 7),
    );
}
export const wallX = (
    x0: number,
    x1: number,
    z: number,
    h: number,
    color = PLUM,
) => wall([x0, x1, z - 0.1, z + 0.1], h, color);
export const wallZ = (
    x: number,
    z0: number,
    z1: number,
    h: number,
    color = PLUM,
) => wall([x - 0.1, x + 0.1, z0, z1], h, color);

export const ground = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    look: { h?: number; color?: string; walkable?: boolean } = {},
): Placed => ({
    piece: 'floor',
    at: [(x0 + x1) / 2, (z0 + z1) / 2],
    options: { w: x1 - x0, d: z1 - z0, ...look },
});

/** Joints between the stones of the road, and a few stones in another shade. */
export const paving = (...[x0, x1, z0, z1]: Spots): Placed =>
    drawn(
        ({ ticks, random }) => {
            for (let z = z0 + 0.6; z < z1; z += 0.85)
                for (let x = x0 + random(0, 1.5); x < x1 - 1.2;) {
                    const w = random(0.7, 1.5);
                    ticks.box(w, 0.004, 0.022, '#8c7a9c', x + w / 2, 0.004, z);
                    if (random() > 0.45)
                        ticks.box(
                            0.022,
                            0.004,
                            0.62,
                            '#8c7a9c',
                            x + w,
                            0.004,
                            z + 0.42,
                        );
                    x += w + random(0.3, 1.2);
                }
        },
        [0, 0],
        Math.round(x0),
    );

type HouseOptions = Extract<Placed, { piece: 'house' }>['options'];
/** A house of the town with its front at `z`, looking south. */
export const home = (
    x0: number,
    x1: number,
    z: number,
    options: Omit<HouseOptions, 'w'>,
    seed = Math.round(x0 * 3 - z),
): Placed => ({
    piece: 'house',
    at: [(x0 + x1) / 2, z],
    seed,
    options: { w: x1 - x0, ...options },
});

/** Keeps the rain off the pavement in front of a house. */
export const awning = (x0: number, x1: number, z: number, color: string) =>
    drawn(
        ({ inked }) => {
            const w = x1 - x0;
            const n = Math.round(w / 0.4);
            for (let i = 0; i < n; i++) {
                const x = (i + 0.5) * (w / n) - w / 2;
                const c = i % 2 ? color : C.cream;
                inked.box(w / n, 0.05, 1.5, c, x, 2.55, 0.72, {
                    rot: [0.2, 0, 0],
                });
                inked.box(w / n, 0.2, 0.04, c, x, 2.2, 1.46);
            }
            for (const side of [-1, 1])
                inked.cyl(
                    0.045,
                    0.045,
                    2.3,
                    C.wood,
                    side * (w / 2 - 0.12),
                    0,
                    1.4,
                );
        },
        [(x0 + x1) / 2, z],
    );

/** White posts along the water. */
export const rail = (x0: number, x1: number, z: number): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            const id = newId();
            inked.box(w, 0.14, 0.3, '#e9dcea', 0, 0, 0);
            inked.box(w, 0.12, 0.2, '#e9dcea', 0, 0.62, 0);
            for (let x = 0.3 - w / 2; x < w / 2; x += 0.55)
                inked.cyl(0.07, 0.09, 0.5, '#d8c6d8', x, 0.13, 0, {
                    sides: 6,
                    id,
                });
            for (let x = -w / 2; x <= w / 2; x += 6.7) {
                inked.box(0.32, 0.86, 0.34, '#e9dcea', x, 0, 0);
                inked.blob(0.15, '#e9dcea', x, 0.98, 0, { facets: 1 });
            }
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.1, 0.1, 0.7]],
    });

/** A paper lantern on an iron arm, with its light on the ground. */
export const lantern = (
    x: number,
    z: number,
    { y = 2.1, pole = false, color = LAMP } = {},
): Placed =>
    own([x, z], {
        draw(world) {
            const { inked, glow } = world;
            if (pole) {
                inked.cyl(0.05, 0.08, y + 0.5, C.ink, -0.3, 0, 0, { sides: 8 });
                inked.box(0.42, 0.05, 0.05, C.ink, -0.12, y + 0.42, 0);
            } else inked.box(0.05, 0.05, 0.4, C.ink, 0, y + 0.42, -0.2);
            glow.add(new SphereGeometry(0.2, 12, 8), color, {
                pos: [0, y + 0.12, 0],
                scale: [1, 1.15, 1],
            });
            for (const dy of [-0.13, 0.34])
                inked.cyl(0.1, 0.1, 0.05, C.wood, 0, y + dy, 0, { sides: 10 });
            inked.box(0.03, 0.22, 0.03, C.red, 0, y - 0.35, 0);
            createDraw(world, LOOK).shine(0, 0.115, 0.4, 1.35, 1);
        },
        circles: pole ? [[-0.3, 0, 0.1]] : [],
    });

/** What the shop sends away. `n` cardboard boxes in a heap. */
export const boxes = (x: number, z: number, n: number, seed = 1): Placed =>
    drawn(
        ({ inked, random }) => {
            for (let i = 0; i < n; i++) {
                const low = i < Math.ceil(n * 0.6);
                const w = random(0.34, 0.52);
                const [px, pz] = [
                    ((i % 3) - 1) * 0.44 + (low ? 0 : 0.2),
                    random(-0.05, 0.05),
                ];
                const y = low ? 0 : 0.4;
                inked.box(w, 0.38, 0.4, i % 2 ? CARD : '#c98d55', px, y, pz, {
                    rot: [0, random(-0.15, 0.15), 0],
                });
                inked.box(0.07, 0.39, 0.41, C.butter, px, y, pz);
            }
        },
        [x, z],
        seed,
    );

export const shelf = (...area: Spots): Placed =>
    own(middle(area), {
        draw({ inked, random }) {
            const [w, d] = [area[1] - area[0], area[3] - area[2]];
            for (const z of [-0.5, 0, 0.5])
                inked.box(w, 2.15, 0.07, C.wood, 0, 0, z * (d - 0.08));
            for (let row = 0; row < 4; row++) {
                const y = 0.08 + row * 0.62;
                inked.box(w, 0.06, d, C.wood, 0, y, 0);
                if (row === 3) continue;
                for (let z = 0.35 - d / 2; z < d / 2 - 0.2; z += 0.52)
                    if (random() > 0.12)
                        inked.box(
                            w * 0.8,
                            random(0.24, 0.46),
                            random(0.3, 0.44),
                            random() > 0.5 ? CARD : '#c98d55',
                            0.04,
                            y + 0.06,
                            z,
                        );
            }
        },
        boxes: [around(area, 2.1)],
    });

export const counter = (...area: Spots): Placed =>
    own(middle(area), {
        draw({ inked, ticks, glow }) {
            const [w, d] = [area[1] - area[0], area[3] - area[2]];
            inked.box(w, 0.86, d - 0.1, C.butter, 0, 0, 0);
            inked.box(w + 0.14, 0.09, d + 0.1, C.wood, 0, 0.86, 0);
            for (let x = 0.25 - w / 2; x < w / 2; x += 0.3)
                ticks.box(0.02, 0.8, 0.01, C.ink, x, 0.03, d / 2 - 0.04);
            // The desk lamp of the picture, and the scales
            inked.cyl(0.13, 0.13, 0.03, C.pink, -w * 0.12, 0.95, -0.1);
            inked.tube(
                [
                    [-w * 0.12, 0.97, -0.1],
                    [-w * 0.16, 1.3, -0.1],
                    [-w * 0.08, 1.45, 0],
                ],
                0.02,
                C.pink,
            );
            inked.add(new ConeGeometry(0.15, 0.17, 10), C.pink, {
                pos: [-w * 0.06, 1.43, 0.02],
            });
            glow.cyl(0.09, 0.09, 0.03, LAMP, -w * 0.06, 1.32, 0.02);
            inked.cyl(0.1, 0.17, 0.24, C.teal, w * 0.12, 0.95, 0, {
                sides: 4,
                rot: [0, Math.PI / 4, 0],
            });
            inked.box(0.42, 0.04, 0.3, C.steel, w * 0.12, 1.24, 0);
        },
        boxes: [around(area, 0.95)],
    });

/** The walls of the shop as you see them from inside: a window, shelves, and Nam's things. */
export const shopWall = (
    x: number,
    z: number,
    clock: number,
    map: number,
): Placed =>
    drawn(
        (world) => {
            const { inked, glow, ticks } = world;
            const { windowAt, plant } = createDraw(world, LOOK);
            windowAt(-0.55, 1.05, 0.1, 1.1, 1.05);
            inked.box(1.5, 0.06, 0.3, C.wood, 2.2, 1.95, 0.22);
            for (const [bx, w] of [
                [1.75, 0.4],
                [2.2, 0.3],
                [2.6, 0.36],
            ])
                inked.box(w, 0.32, 0.26, CARD, bx, 2.01, 0.22);
            plant(-3.05, 0, 0.45, 1.4, C.pink);
            // Half past eight, and a minute
            const cx = clock - x;
            for (const [r, color, dz] of [
                [0.3, C.ink, 0.11],
                [0.25, C.paper, 0.14],
            ] as const)
                inked.cyl(r, r, 0.05, color, cx, 1.8, dz, {
                    rot: [Math.PI / 2, 0, 0],
                    sides: 20,
                });
            inked.box(0.03, 0.19, 0.03, C.ink, cx + 0.01, 1.63, 0.19);
            inked.box(0.035, 0.14, 0.03, C.ink, cx - 0.05, 1.74, 0.19, {
                rot: [0, 0, 1.9],
            });
            // Where the customers live
            const mx = map - x;
            inked.box(1.24, 0.92, 0.05, C.wood, mx, 1.08, 0.12);
            inked.box(1.12, 0.8, 0.03, '#cfe3c8', mx, 1.14, 0.15);
            ticks.box(1.1, 0.07, 0.01, C.sky, mx, 1.45, 0.18, {
                rot: [0, 0, 0.2],
            });
            ticks.box(0.05, 0.76, 0.01, C.paper, mx - 0.2, 1.16, 0.18);
            ticks.box(1.08, 0.04, 0.01, C.paper, mx, 1.32, 0.18);
            for (const [px, py, color] of [
                [-0.35, 1.7, C.red],
                [-0.1, 1.38, C.pink],
                [0.2, 1.66, C.sun],
                [0.4, 1.28, C.red],
            ] as const)
                glow.add(new SphereGeometry(0.045, 8, 6), color, {
                    pos: [mx + px, py, 0.2],
                });
        },
        [x, z],
    );

export const ceilingLamp = (x: number, z: number): Placed =>
    drawn(
        (world) => {
            createDraw(world, LOOK).shine(0, 0.04, 0, 2.6, 1.7);
        },
        [x, z],
    );

export const roof = (...area: Spots): Placed => {
    const [w, d] = [area[1] - area[0] + 0.4, area[3] - area[2] + 0.4];
    return own(middle(area), {
        draw({ inked }) {
            const rows = 9;
            for (let i = 0; i < rows; i++)
                inked.box(
                    w,
                    0.13,
                    d / rows + 0.08,
                    i % 2 ? TILE : '#b9544f',
                    0,
                    3.35 - i * 0.05,
                    (i + 0.5) * (d / rows) - d / 2,
                    { rot: [0.12, 0, 0] },
                );
            inked.box(1.3, 0.4, 0.08, C.teal, -1.2, 2.45, d / 2 - 0.1);
        },
        boxes: [around(area, 3.4, 2.9)],
    });
};

/** Red roof, two lanterns, bowls and stools: you know it from both sides. */
export const stall = (...area: Spots): Placed =>
    own(
        middle(area),
        {
            draw(world) {
                const { inked, glow, sign } = world;
                const { stool, shine, plant } = createDraw(world, LOOK);
                const [w, d] = [area[1] - area[0], area[3] - area[2]];
                for (const x of [-1, 1])
                    for (const z of [-1, 1])
                        inked.cyl(
                            0.07,
                            0.07,
                            2.4,
                            C.wood,
                            x * (w / 2 - 0.15),
                            0,
                            z * (d / 2 - 0.1),
                        );
                inked.box(w - 0.3, 2.1, 0.08, '#8a4a4a', 0, 0, 0.1 - d / 2);
                for (let i = 0; i < 6; i++)
                    inked.box(
                        w + 0.5,
                        0.07,
                        (d + 1) / 6 + 0.05,
                        i % 2 ? C.red : '#c24440',
                        0,
                        2.62 - i * 0.1,
                        ((i + 0.5) * (d + 1)) / 6 - d / 2 - 0.35,
                        { rot: [0.25, 0, 0] },
                    );
                // Read from above, from the street and from the lane behind.
                sign('MÌ NÓNG', 2.6, 0.95, 0, 2.62, 0, {
                    rot: [-Math.PI / 2 + 0.28, 0, 0],
                    background: '#c24440',
                    color: C.cream,
                });
                inked.box(w - 0.7, 0.85, 0.6, C.wood, 0, 0, d / 2 - 0.35);
                inked.box(w - 0.5, 0.08, 0.75, C.butter, 0, 0.85, d / 2 - 0.35);
                for (let i = 0; i < 5; i++)
                    inked.cyl(
                        0.16,
                        0.09,
                        0.13,
                        i % 2 ? C.paper : C.sky,
                        i * 0.42 - 1.6,
                        0.93,
                        d / 2 - 0.3,
                    );
                inked.cyl(0.3, 0.3, 0.42, C.steel, 1.35, 0.93, d / 2 - 0.45);
                glow.cyl(0.25, 0.25, 0.03, '#ffb46a', 1.35, 1.34, d / 2 - 0.45);
                for (const x of [-1, 1])
                    glow.add(new SphereGeometry(0.24, 12, 8), LAMP, {
                        pos: [x * (w / 2 - 0.35), 1.95, d / 2 + 0.1],
                    });
                [C.red, C.teal, C.sun, C.red].forEach((color, i) =>
                    stool(i * 0.95 - 1.5, 0, d / 2 + 0.38, color),
                );
                plant(w / 2 - 0.1, 0, d / 2 + 0.35, 1.2, C.pink);
                shine(0, 0.03, d / 2 + 0.8, w * 0.62, 1.4);
            },
            boxes: [around(area, 2.6)],
            circles: [-1.5, -0.55, 0.4, 1.35, area[1] - area[0] - 2.55].map(
                (x): Circle => [x, (area[3] - area[2]) / 2 + 0.38, 0.22],
            ),
        },
        3,
    );

export function drawScooter({ inked }: Pick<World, 'inked'>, color: string) {
    const body = newId();
    for (const x of [-0.58, 0.58]) {
        inked.add(new TorusGeometry(0.24, 0.08, 8, 18), C.ink, {
            pos: [x, 0.32, 0],
        });
        inked.cyl(0.11, 0.11, 0.1, C.steel, x, 0.27, 0, {
            rot: [Math.PI / 2, 0, 0],
        });
    }
    inked.add(new SphereGeometry(0.32, 14, 10), color, {
        pos: [-0.4, 0.62, 0],
        scale: [1.45, 0.85, 0.75],
        id: body,
    });
    inked.box(0.62, 0.1, 0.3, color, 0.08, 0.34, 0, { id: body });
    inked.box(0.1, 0.74, 0.42, color, 0.46, 0.36, 0, {
        rot: [0, 0, 0.28],
        id: body,
    });
    inked.box(0.82, 0.13, 0.28, C.ink, -0.34, 0.86, 0);
    inked.box(0.06, 0.06, 0.68, C.ink, 0.27, 1.2, 0);
    inked.cyl(0.1, 0.1, 0.1, C.sun, 0.44, 1.06, 0, {
        rot: [0, 0, Math.PI / 2],
    });
}
export const scooter = (x: number, z: number, color: string): Placed =>
    own([x, z], {
        draw: (world) => drawScooter(world, color),
        circles: [-0.6, -0.2, 0.2, 0.6].map((dx): Circle => [dx, 0, 0.24]),
    });

/** Cold tea at any hour. */
export const machine = (x: number, z: number): Placed =>
    own([x, z], {
        draw(world) {
            const { inked, glow } = world;
            inked.box(0.9, 1.75, 0.55, C.blue, 0, 0, 0);
            glow.box(0.6, 0.95, 0.04, '#dff3ff', -0.08, 0.68, 0.28);
            for (let row = 0; row < 3; row++)
                for (let i = 0; i < 4; i++)
                    inked.cyl(
                        0.05,
                        0.05,
                        0.18,
                        [C.red, C.sun, C.leaf, C.pink][(i + row) % 4],
                        i * 0.14 - 0.29,
                        0.74 + row * 0.3,
                        0.31,
                        { sides: 7 },
                    );
            inked.box(0.6, 0.2, 0.05, C.ink, -0.08, 0.3, 0.27);
            for (let i = 0; i < 3; i++)
                glow.box(0.08, 0.06, 0.04, C.sun, 0.34, 1.2 - i * 0.14, 0.28);
            createDraw(world, LOOK).shine(0, 0.03, 0.8, 0.9, 0.7);
        },
        boxes: [[-0.45, 0.45, -0.28, 0.28, 1.7]],
    });

export const bin = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(0.26, 0.21, 0.6, C.leafDark, 0, 0, 0, { sides: 12 });
            inked.cyl(0.29, 0.29, 0.07, C.leaf, 0, 0.6, 0, {
                sides: 12,
                rot: [0.12, 0, 0.1],
            });
        },
        circles: [[0, 0, 0.28]],
    });

/** Low enough to look over. */
export const bushes = (x0: number, x1: number, z: number): Placed =>
    drawn(
        ({ inked, random }) => {
            for (let x = x0 + 0.4; x < x1; x += random(0.6, 1.1))
                inked.blob(
                    random(0.35, 0.6),
                    random() > 0.5 ? C.leaf : C.leafDark,
                    x,
                    0.3,
                    z + random(-0.5, 0.5),
                    { facets: 2 },
                );
        },
        [0, 0],
        Math.round(x0 - z),
    );

const STEPS = 6;
/** Up to a terrace that leads nowhere. */
export const stairs = (x0: number, x1: number, z: number): Placed[] => [
    ...Array.from({ length: STEPS }, (_, i) =>
        ground(x0, x1, z - 0.4 * (i + 1), z - 0.4 * i, {
            h: 0.18 * (i + 1),
            color: '#ecd9cf',
        }),
    ),
    ground(x0, x1, z - 4.6, z - 0.4 * STEPS, {
        h: 0.18 * (STEPS + 1),
        color: '#ecd9cf',
    }),
    wallX(x0, x1, z - 4.7, 2.3),
    wallZ(x0, z - 4.6, z, 2.1),
    wallZ(x1, z - 4.6, z, 2.1),
];

/** Where Nam's motorbike stood. */
export const tyres = (x: number, z: number): Placed =>
    drawn(
        ({ ticks }) => {
            for (let i = 0; i < 26; i++) {
                const a = i * 0.13;
                ticks.box(
                    0.16,
                    0.006,
                    0.07,
                    '#4a3350',
                    a,
                    0.008,
                    Math.pow(i / 26, 2) * 1.6,
                    { rot: [0, 0.5 - i * 0.05, 0] },
                );
            }
        },
        [x, z],
    );

/** The old theatre at the end of the street: a fox, if you look twice. */
export const theatre = (x: number, z: number): Placed => ({
    ...own([x, z], {
        draw({ inked, glow }) {
            const [stone, tile] = ['#a06a6e', '#d9693f'];
            inked.box(15, 9, 6, stone, 0, 0, -3);
            for (const side of [-1, 1]) {
                inked.box(4.4, 6, 4.4, '#8e5c66', side * 9, 0, -2.4);
                inked.add(new ConeGeometry(3.6, 2.4, 4), tile, {
                    pos: [side * 9, 7.2, -2.4],
                    rot: [0, Math.PI / 4, 0],
                });
                // Ears, then eyes
                inked.add(new ConeGeometry(2.6, 6, 4), tile, {
                    pos: [side * 4.6, 13.2, -2],
                    rot: [0, Math.PI / 4, side * -0.16],
                });
                glow.add(new CircleGeometry(1.15, 18), LAMP, {
                    pos: [side * 3.3, 7.3, 0.35],
                    scale: [1.35, 0.6, 1],
                    rot: [0, 0, side * 0.38],
                });
                inked.box(0.32, 1.1, 0.1, C.ink, side * 3.2, 6.75, 0.42);
                for (const wx of [4.9, 6.5])
                    glow.box(0.8, 2, 0.1, LAMP, side * wx, 1.6, 0.05);
                glow.box(0.9, 2.2, 0.1, LAMP, side * 9, 2.2, -0.15);
                glow.add(new SphereGeometry(0.5, 12, 8), LAMP, {
                    pos: [side * 2.6, 3.4, 0.7],
                });
            }
            inked.add(new ConeGeometry(7.6, 5.4, 4), tile, {
                pos: [0, 11, -2.6],
                rot: [0, Math.PI / 4, 0],
            });
            // Snout and nose over the door
            inked.add(new ConeGeometry(2.4, 4.2, 4), '#f1d5bd', {
                pos: [0, 5.7, 0.4],
                rot: [Math.PI, Math.PI / 4, 0],
                scale: [1, 1, 0.5],
            });
            inked.add(new SphereGeometry(0.5, 12, 8), C.ink, {
                pos: [0, 4, 1.1],
            });
            glow.box(2.6, 3, 0.1, LAMP, 0, 0.1, 0.05);
            inked.box(0.12, 3, 0.2, C.wood, 0, 0.1, 0.1);
        },
    }),
    turn: 3,
});

/** Dark water, and what the lamps of the other side leave on it. */
export const canal = (x0: number, x1: number, z: number): Placed =>
    drawn(({ inked, ticks, random }) => {
        inked.add(new PlaneGeometry(x1 - x0, 9, 20, 2), '#4a4a96', {
            pos: [(x0 + x1) / 2, -0.6, z + 4.6],
            rot: [-Math.PI / 2, 0, 0],
        });
        for (let x = x0 + 2; x < x1; x += random(2.5, 5))
            for (let i = 0; i < 6; i++)
                ticks.box(
                    random(0.2, 0.7),
                    0.01,
                    0.07,
                    i % 3 ? '#f0b765' : '#ffe0a0',
                    x + random(-0.12, 0.12),
                    -0.58,
                    z + 0.6 + i * 0.32,
                );
    });
