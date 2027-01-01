/** What the market hall is built from. Each piece has its front to the south, where the camera is. */
import { ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import type { Box } from '@/features/town/engine/walk';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { drawn, own } from '../../../street/data/parts';
import { INK, WHITE } from '../../../street/engine/models';
import type { Area } from '../../../street/logic/spot';

export const CREAM = '#f7e3c6';
export const TILE = '#d9743f';
export const TILE_DARK = '#c05f34';
export const WOOD = '#a8683f';
export const DARK_WOOD = '#7a4632';
export const STONE = '#e6d3c0';
export const LEAF = '#5fa04e';

const around = ([x0, x1, z0, z1]: Area, h: number, y?: number): Box => [
    (x0 - x1) / 2,
    (x1 - x0) / 2,
    (z0 - z1) / 2,
    (z1 - z0) / 2,
    h,
    y,
];
const middle = ([x0, x1, z0, z1]: Area) =>
    [(x0 + x1) / 2, (z0 + z1) / 2] as const;
const size = ([x0, x1, z0, z1]: Area) => [x1 - x0, z1 - z0] as const;

/* The house */

export const pillar = (x: number, z: number, h = 4.2): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.box(0.9, 0.3, 0.9, STONE, 0, 0, 0);
            inked.cyl(0.26, 0.31, h - 0.6, CREAM, 0, 0.3, 0, { sides: 16 });
            inked.cyl(0.42, 0.28, 0.2, STONE, 0, h - 0.32, 0, { sides: 16 });
            inked.box(0.95, 0.14, 0.95, TILE, 0, h - 0.12, 0);
        },
        boxes: [[-0.42, 0.42, -0.42, 0.42, h]],
    });

/** A wall with round windows on the sea, and tiles on top. */
export const longWall = (
    x0: number,
    x1: number,
    z: number,
    h: number,
    windows = true,
): Placed =>
    own(
        [(x0 + x1) / 2, z],
        {
            draw({ inked, ticks, glow, random }) {
                const w = x1 - x0;
                inked.box(w, h, 0.3, CREAM, 0, 0, 0);
                inked.box(w, 0.7, 0.06, '#d9b9a4', 0, 0, 0.17);
                for (let i = 0; i < 3; i++)
                    inked.box(
                        w + 0.2,
                        0.12,
                        0.42,
                        i % 2 ? TILE_DARK : TILE,
                        0,
                        h - 0.05 + i * 0.16,
                        0.42 - i * 0.28,
                        { rot: [0.35, 0, 0] },
                    );
                for (let x = 0.2 - w / 2; x < w / 2; x += 0.42)
                    ticks.box(0.03, 0.02, 0.4, '#a04a2a', x, h + 0.06, 0.44, {
                        rot: [0.35, 0, 0],
                    });
                if (!windows) return;
                const n = Math.max(1, Math.floor(w / 4.2));
                for (let i = 0; i < n; i++) {
                    const x = ((i + 0.5) / n - 0.5) * w;
                    inked.box(1.9, 1.5, 0.1, '#8fd3e0', x, 1.15, 0.13);
                    inked.cyl(0.95, 0.95, 0.1, '#8fd3e0', x, 2.6, 0.13, {
                        rot: [Math.PI / 2, 0, 0],
                        sides: 24,
                    });
                    // The sea, and a sail
                    glow.box(1.8, 0.5, 0.02, '#4ba8c9', x, 1.2, 0.2);
                    glow.add(new ConeGeometry(0.16, 0.4, 3), WHITE, {
                        pos: [x + random(-0.5, 0.5), 1.85, 0.21],
                        scale: [1, 1, 0.1],
                    });
                    inked.box(0.07, 2.3, 0.08, WHITE, x, 1.15, 0.2);
                    inked.box(1.95, 0.08, 0.12, WHITE, x, 1.9, 0.2);
                    inked.box(2.2, 0.12, 0.3, WOOD, x, 1.05, 0.25);
                    for (let k = 0; k < 5; k++)
                        inked.blob(
                            random(0.13, 0.2),
                            k % 2 ? '#e0559a' : LEAF,
                            x - 0.9 + k * 0.45,
                            1.28,
                            0.3,
                            { facets: 1 },
                        );
                }
            },
            boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.16, 0.16, h]],
        },
        Math.round(x0 * 3 + 7),
    );

/** Between the pillars on the open side: you see over it. */
export const parapet = (x0: number, x1: number, z: number): Placed =>
    own(
        [(x0 + x1) / 2, z],
        {
            draw({ inked, random }) {
                const w = x1 - x0;
                inked.box(w, 0.5, 0.34, CREAM, 0, 0, 0);
                inked.box(w, 0.1, 0.46, TILE, 0, 0.5, 0);
                for (let x = 0.5 - w / 2; x < w / 2 - 0.3; x += random(0.5, 1))
                    inked.blob(
                        random(0.14, 0.26),
                        random() > 0.45 ? '#e0559a' : LEAF,
                        x,
                        random(0.55, 0.72),
                        random(-0.1, 0.14),
                        { facets: 1 },
                    );
            },
            boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.17, 0.17, 0.6]],
        },
        Math.round(x0 + z),
    );
export const sideWall = (
    x: number,
    z0: number,
    z1: number,
    h: number,
    color = CREAM,
): Placed =>
    own([x, (z0 + z1) / 2], {
        draw({ inked }) {
            const d = z1 - z0;
            inked.box(0.3, h, d, color, 0, 0, 0);
            inked.box(0.5, 0.14, d + 0.1, TILE, 0, h, 0);
            inked.box(0.36, 0.6, d, '#d9b9a4', 0, 0, 0);
        },
        boxes: [[-0.15, 0.15, (z0 - z1) / 2, (z1 - z0) / 2, h]],
    });
/** A low wall that keeps a shop together. */
export const lowWall = (...[x0, x1, z0, z1, color]: [...Area, string]) =>
    own(middle([x0, x1, z0, z1]), {
        draw({ inked }) {
            const [w, d] = size([x0, x1, z0, z1]);
            inked.box(w, 0.85, d, color, 0, 0, 0);
            inked.box(w + 0.1, 0.1, d + 0.1, WOOD, 0, 0.85, 0);
        },
        boxes: [around([x0, x1, z0, z1], 0.95)],
    });

/** Two posts, a striped awning between them, and a name to read from above. */
export const gateway = (
    x0: number,
    x1: number,
    z: number,
    name: string,
    color: string,
): Placed =>
    own([(x0 + x1) / 2, z], {
        draw(world) {
            const { inked, sign } = world;
            const w = x1 - x0;
            for (const side of [-1, 1])
                inked.box(0.22, 2.5, 0.22, WOOD, (side * w) / 2, 0, 0);
            inked.box(w + 0.5, 0.95, 0.16, WOOD, 0, 2.35, 0);
            sign(name, w + 0.1, 0.75, 0, 2.83, 0.1, {
                background: WHITE,
                color: INK,
            });
            stripes(inked, w + 0.5, color, 0, 2.3, 0.35);
        },
        boxes: [
            [(x0 - x1) / 2 - 0.11, (x0 - x1) / 2 + 0.11, -0.11, 0.11, 2.5],
            [(x1 - x0) / 2 - 0.11, (x1 - x0) / 2 + 0.11, -0.11, 0.11, 2.5],
            [(x0 - x1) / 2, (x1 - x0) / 2, -0.1, 0.6, 3.3, 2.2],
        ],
    });
function stripes(
    b: Batch,
    w: number,
    color: string,
    x: number,
    y: number,
    z: number,
    deep = 0.8,
) {
    const n = Math.max(3, Math.round(w / 0.42));
    for (let i = 0; i < n; i++) {
        const at = x + (i + 0.5) * (w / n) - w / 2;
        const c = i % 2 ? color : WHITE;
        b.box(w / n, 0.05, deep, c, at, y, z, { rot: [0.35, 0, 0] });
        b.cyl(
            w / n / 2,
            w / n / 2,
            0.05,
            c,
            at,
            y - deep * 0.19,
            z + deep * 0.47,
            { rot: [Math.PI / 2, 0, 0], sides: 10 },
        );
    }
}

/* Fruit, at any size */

type Draw = (b: Batch, x: number, y: number, z: number, s: number) => void;
export const apple: Draw = (b, x, y, z, s) => {
    b.add(new SphereGeometry(0.5, 20, 14), '#dc3b38', {
        pos: [x, y + 0.46 * s, z],
        scale: [s, s * 0.93, s],
    });
    b.add(new SphereGeometry(0.12, 8, 6), '#f58a72', {
        pos: [x + 0.24 * s, y + 0.66 * s, z + 0.35 * s],
        scale: [s * 0.8, s, s * 0.4],
    });
    b.cyl(0.03 * s, 0.045 * s, 0.24 * s, DARK_WOOD, x, y + 0.84 * s, z, {
        rot: [0, 0, -0.2],
    });
    b.add(new SphereGeometry(0.15, 10, 6), LEAF, {
        pos: [x + 0.17 * s, y + 1.02 * s, z],
        scale: [s * 1.2, s * 0.25, s * 0.6],
        rot: [0, 0, 0.35],
    });
};
export const melon: Draw = (b, x, y, z, s) => {
    b.add(new SphereGeometry(0.5, 20, 14), '#3f8a4a', {
        pos: [x, y + 0.42 * s, z],
        scale: [s * 1.25, s * 0.86, s],
    });
    for (let i = 0; i < 5; i++)
        b.add(new TorusGeometry(0.5, 0.025, 5, 24), '#9fd06a', {
            pos: [x, y + 0.42 * s, z],
            rot: [(i * Math.PI) / 5, 0, 0],
            scale: [s * 1.26, s * 0.87, s * 1.01],
        });
};
export const orange: Draw = (b, x, y, z, s) => {
    b.add(new SphereGeometry(0.5, 16, 12), '#f59a2e', {
        pos: [x, y + 0.48 * s, z],
        scale: [s, s, s],
    });
    b.cyl(0.05 * s, 0.07 * s, 0.05 * s, LEAF, x, y + 0.95 * s, z);
};
export const egg: Draw = (b, x, y, z, s) =>
    void b.add(new SphereGeometry(0.5, 20, 14), '#fbe9d0', {
        pos: [x, y + 0.6 * s, z],
        scale: [s * 0.9, s * 1.2, s * 0.9],
    });
export const banana: Draw = (b, x, y, z, s) => {
    const id = newId();
    b.tube(
        [
            [x - 0.45 * s, y + 0.3 * s, z],
            [x - 0.2 * s, y + 0.1 * s, z + 0.06 * s],
            [x + 0.15 * s, y + 0.1 * s, z + 0.06 * s],
            [x + 0.45 * s, y + 0.32 * s, z],
        ],
        0.1 * s,
        '#ffd23e',
        { id },
    );
    for (const side of [-1, 1])
        b.add(new SphereGeometry(0.1 * s, 8, 6), '#8a5a2e', {
            pos: [x + side * 0.46 * s, y + 0.32 * s, z],
            id: side < 0 ? id : undefined,
        });
};
export const carrot: Draw = (b, x, y, z, s) => {
    b.add(new ConeGeometry(0.16, 0.9, 12), '#f0822e', {
        pos: [x, y + 0.45 * s, z],
        rot: [Math.PI, 0, 0],
        scale: [s, s, s],
    });
    for (const turn of [-0.4, 0, 0.4])
        b.add(new ConeGeometry(0.05, 0.42, 6), LEAF, {
            pos: [x + turn * 0.25 * s, y + 1.05 * s, z],
            rot: [0, 0, -turn],
            scale: [s, s, s],
        });
};
/** A basket with a heap of something in it. */
function basket(world: World, x: number, z: number, what: Draw, s: number) {
    const { inked, ticks, random } = world;
    inked.cyl(0.46, 0.36, 0.36, '#d9a86a', x, 0, z, { sides: 18 });
    for (const y of [0.1, 0.2])
        ticks.add(new TorusGeometry(0.43, 0.012, 4, 20), DARK_WOOD, {
            pos: [x, y, z],
            rot: [Math.PI / 2, 0, 0],
        });
    for (let i = 0; i < 6; i++) {
        const a = (i / 5) * Math.PI * 2;
        const r = i === 5 ? 0 : 0.24;
        what(
            inked,
            x + Math.cos(a) * r,
            0.28 + (i === 5 ? 0.16 : 0) + random(0, 0.03),
            z + Math.sin(a) * r,
            s,
        );
    }
}

/* Stalls */

const WARES = { apple, melon, orange, banana, carrot, egg } as const;
export type Ware = keyof typeof WARES;
/** A table with an awning over its back half, and what is sold on it. */
export const fruitStall = (
    area: Area,
    color: string,
    wares: readonly (readonly [Ware, size: number, n: number])[],
    name?: string,
): Placed =>
    own(
        middle(area),
        {
            draw(world) {
                const { inked, sign, random } = world;
                const [w, d] = size(area);
                const back = -d / 2 + 0.15;
                for (const x of [-1, 1])
                    for (const z of [back, d / 2 - 0.25])
                        inked.box(0.14, 2.35, 0.14, WOOD, x * (w / 2), 0, z);
                inked.box(w - 0.1, 0.75, d - 0.5, WOOD, 0, 0, 0);
                inked.box(w + 0.1, 0.1, d - 0.3, '#e0b070', 0, 0.75, 0);
                for (let x = 0.35 - w / 2; x < w / 2; x += 0.5)
                    inked.box(
                        0.05,
                        0.7,
                        0.03,
                        DARK_WOOD,
                        x,
                        0.02,
                        d / 2 - 0.24,
                    );
                stripes(inked, w + 0.5, color, 0, 2.5, back + 0.5, 1.5);
                if (name) {
                    inked.box(2.7, 0.66, 0.06, WOOD, 0, 2.55, back + 1.28);
                    sign(name, 2.5, 0.54, 0, 2.88, back + 1.33, {
                        background: WHITE,
                        color: INK,
                    });
                }
                const each = w / wares.length;
                wares.forEach(([ware, s, n], i) => {
                    const x0 = (i + 0.5) * each - w / 2;
                    for (let k = 0; k < n; k++)
                        WARES[ware](
                            inked,
                            x0 + (n === 1 ? 0 : ((k % 3) - 1) * s * 0.85),
                            0.85 + (k > 5 ? s * 0.7 : 0),
                            (k % 6 < 3 ? -0.3 : 0.35) * Math.min(1, s * 1.4) +
                                random(-0.04, 0.04),
                            s,
                        );
                });
            },
            boxes: [
                around(area, 0.9),
                [
                    (area[0] - area[1]) / 2,
                    (area[1] - area[0]) / 2,
                    (area[2] - area[3]) / 2,
                    (area[2] - area[3]) / 2 + 1.5,
                    2.8,
                    2.1,
                ],
            ],
        },
        Math.round(area[0] + area[2] + 40),
    );
export const baskets = (
    x: number,
    z: number,
    wares: readonly Ware[],
    s = 0.3,
): Placed =>
    own([x, z], {
        draw(world) {
            wares.forEach((ware, i) =>
                basket(world, i * 1.05, 0, WARES[ware], s),
            );
        },
        circles: wares.map((_, i) => [i * 1.05, 0, 0.46] as const),
    });
/** One of them, far too big. */
export const giant = (
    ware: Ware,
    x: number,
    z: number,
    s: number,
    turn = 0,
): Placed =>
    own([x, z], {
        draw: ({ inked }) =>
            inked.at(0, 0, 0, turn, () => WARES[ware](inked, 0, 0, 0, s)),
        circles: [[0, 0, s * 0.42]],
    });

export const crate = (
    x: number,
    z: number,
    w = 0.8,
    h = 0.7,
    color = '#c98d55',
): Placed =>
    own([x, z], {
        draw: ({ inked }) => drawCrate(inked, 0, 0, 0, w, h, w, color),
        boxes: [[-w / 2, w / 2, -w / 2, w / 2, h]],
    });
export function drawCrate(
    b: Batch,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
) {
    const id = newId();
    b.box(w, h, d, color, x, y, z, { id });
    const post = Math.min(0.09, w / 8);
    for (const sx of [-1, 1])
        b.box(
            post,
            h,
            0.03,
            DARK_WOOD,
            x + (sx * (w - post)) / 2,
            y,
            z + d / 2 + 0.01,
        );
    for (const k of [0, 1])
        b.box(
            w,
            post,
            0.03,
            DARK_WOOD,
            x,
            y + k * (h - post),
            z + d / 2 + 0.012,
        );
}
/** A motorbike you could put in your pocket, and other things that are far too small. */
export const tinyThings = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(0.42, 0.36, 0.5, WOOD, 0, 0, 0, { sides: 16 });
            inked.cyl(0.48, 0.48, 0.06, '#e0b070', 0, 0.5, 0, { sides: 16 });
            for (const [dx, dz, color] of [
                [-0.2, 0.1, '#4f8fc4'],
                [0.08, 0.2, '#d9534f'],
                [0.22, -0.08, '#f2b63a'],
                [-0.08, -0.16, '#7ab86a'],
            ] as const) {
                for (const side of [-0.05, 0.05])
                    inked.add(new TorusGeometry(0.025, 0.011, 5, 10), INK, {
                        pos: [dx + side, 0.59, dz],
                    });
                inked.box(0.09, 0.035, 0.03, color, dx, 0.59, dz);
                inked.box(0.05, 0.014, 0.034, INK, dx - 0.02, 0.63, dz);
                inked.box(0.012, 0.055, 0.05, INK, dx + 0.05, 0.61, dz);
            }
        },
        circles: [[0, 0, 0.46]],
    });
/** A cup to take a bath in. */
export const giantCup = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, ticks }) {
            inked.cyl(1, 0.66, 1.15, '#8fb8dd', 0, 0.06, 0, { sides: 28 });
            inked.cyl(1.35, 1.1, 0.1, WHITE, 0, 0, 0, { sides: 28 });
            inked.cyl(0.9, 0.9, 0.03, '#b9763a', 0, 1.15, 0, { sides: 28 });
            inked.add(new TorusGeometry(0.34, 0.09, 8, 18), '#8fb8dd', {
                pos: [1.05, 0.66, 0],
            });
            for (const a of [0.6, 1.2, 1.9, 2.5])
                ticks.add(new SphereGeometry(0.09, 8, 6), WHITE, {
                    pos: [Math.cos(a) * 0.83, 0.62, Math.sin(a) * 0.83],
                    scale: [1, 1, 0.4],
                });
        },
        circles: [[0, 0, 1.1]],
    });
export const plantPot = (x: number, z: number, s = 1): Placed =>
    own([x, z], {
        draw({ inked, random }) {
            inked.cyl(0.3 * s, 0.22 * s, 0.42 * s, TILE, 0, 0, 0);
            for (let i = 0; i < 6; i++)
                inked.blob(
                    random(0.17, 0.27) * s,
                    i % 3 ? LEAF : '#e0559a',
                    random(-0.2, 0.2) * s,
                    random(0.55, 1) * s,
                    random(-0.18, 0.18) * s,
                    { facets: 1 },
                );
        },
        circles: [[0, 0, 0.3 * s]],
    });
/** Little flags on a rope. */
export const flags = (x0: number, x1: number, z: number, y = 3.7): Placed =>
    drawn(
        ({ inked }) => {
            const n = Math.round((x1 - x0) / 0.55);
            const dip = (k: number) => y - Math.sin(k * Math.PI) * 0.7;
            inked.tube(
                Array.from(
                    { length: 9 },
                    (_, i) =>
                        [x0 + (i / 8) * (x1 - x0), dip(i / 8), z] as const,
                ),
                0.015,
                INK,
            );
            for (let i = 1; i < n; i++)
                inked.add(
                    new ConeGeometry(0.17, 0.32, 3),
                    ['#e0559a', '#fbd452', '#5fb3b3', '#f0822e'][i % 4],
                    {
                        pos: [x0 + (i / n) * (x1 - x0), dip(i / n) - 0.17, z],
                        rot: [Math.PI, 0, 0],
                        scale: [1, 1, 0.12],
                    },
                );
        },
        [0, 0],
        3,
    );

/* The bakery */

export const oven = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, ticks, glow }) {
            const brick = '#c9694a';
            inked.box(3.4, 1.15, 1.7, brick, 0, 0, 0);
            inked.add(
                new SphereGeometry(1.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
                '#d87a56',
                { pos: [0, 1.1, 0], scale: [1, 0.78, 0.52] },
            );
            inked.cyl(0.26, 0.32, 1.5, brick, 0.9, 2, -0.3);
            for (let row = 0; row < 4; row++)
                for (let i = 0; i < 8; i++)
                    if ((i + row) % 3)
                        ticks.box(
                            0.3,
                            0.02,
                            0.01,
                            '#8a3f2c',
                            i * 0.42 - 1.5 + (row % 2) * 0.2,
                            0.14 + row * 0.27,
                            0.87,
                        );
            // Its mouth
            glow.cyl(0.98, 0.98, 0.12, '#ff9a3c', 0, 0.78, 0.84, {
                rot: [Math.PI / 2, 0, 0],
                sides: 26,
            });
            glow.cyl(0.66, 0.66, 0.14, '#ffd98a', 0, 0.78, 0.85, {
                rot: [Math.PI / 2, 0, 0],
                sides: 26,
            });
            inked.add(new TorusGeometry(1.03, 0.14, 8, 26), '#8a4a3a', {
                pos: [0, 0.84, 0.9],
            });
        },
        boxes: [[-1.7, 1.7, -0.85, 0.85, 2.3]],
    });
/** A wall shelf with sacks, jars and bottles on two boards, and a place for one thing below. */
export const pantry = (x: number, z: number, w: number): Placed =>
    own([x, z], {
        draw({ inked, random }) {
            for (const side of [-1, 0, 1])
                inked.box(
                    0.1,
                    2.1,
                    0.55,
                    WOOD,
                    side * (w / 2 - 0.05),
                    0,
                    -0.05,
                );
            for (const y of [0.35, 1.05, 1.75])
                inked.box(w, 0.08, 0.6, '#c98d55', 0, y, 0);
            for (let i = 0; i < Math.floor(w / 0.34); i++) {
                const px = i * 0.34 - w / 2 + 0.24;
                const jar = ['#e0559a', '#fbd452', '#7ab86a', '#e9a87c'][i % 4];
                inked.cyl(0.11, 0.11, random(0.22, 0.34), jar, px, 1.83, 0);
                if (i % 3)
                    inked.cyl(0.12, 0.13, 0.28, WHITE, px, 1.13, 0.02, {
                        sides: 10,
                    });
                else
                    inked.blob(0.17, '#ead7b4', px, 1.3, 0, {
                        facets: 1,
                    });
            }
        },
        boxes: [[-w / 2, w / 2, -0.32, 0.3, 2.1]],
    });
export const bench = (area: Area, top: string): Placed =>
    own(middle(area), {
        draw({ inked }) {
            const [w, d] = size(area);
            for (const x of [-1, 1])
                for (const z of [-1, 1])
                    inked.box(
                        0.14,
                        0.72,
                        0.14,
                        WOOD,
                        x * (w / 2 - 0.12),
                        0,
                        z * (d / 2 - 0.12),
                    );
            inked.box(w, 0.12, d, top, 0, 0.7, 0);
        },
        boxes: [around(area, 0.82)],
    });
/** Loaves and buns on whatever is `y` high. */
export const loaves = (x: number, y: number, z: number, n: number) =>
    drawn(
        ({ inked, ticks }) => {
            for (let i = 0; i < n; i++) {
                const px = i * 0.36;
                inked.add(new SphereGeometry(0.17, 14, 9), '#dd9a4e', {
                    pos: [px, y + 0.09, (i % 2) * 0.16],
                    scale: [1, 0.7, 1.3],
                });
                for (const k of [-1, 0, 1])
                    ticks.box(
                        0.18,
                        0.01,
                        0.025,
                        '#fff0d0',
                        px,
                        y + 0.2,
                        (i % 2) * 0.16 + k * 0.08,
                        { rot: [0, 0.5, 0] },
                    );
            }
        },
        [x, z],
        n,
    );

/* The tailor */

export const mannequin = (x: number, z: number, color: string, s = 1): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(0.03 * s, 0.03 * s, 0.9 * s, INK, 0, 0, 0);
            inked.cyl(0.25 * s, 0.28 * s, 0.05 * s, WOOD, 0, 0, 0);
            inked.add(new SphereGeometry(0.24, 16, 12), color, {
                pos: [0, 1.15 * s, 0],
                scale: [s, s * 1.35, s * 0.8],
            });
            inked.cyl(0.24 * s, 0.4 * s, 0.5 * s, color, 0, 0.5 * s, 0, {
                sides: 18,
            });
            inked.cyl(0.06 * s, 0.08 * s, 0.14 * s, '#e0b070', 0, 1.42 * s, 0);
        },
        circles: [[0, 0, 0.3 * s]],
    });
export const fabrics = (x: number, z: number, n: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            for (let i = 0; i < n; i++) {
                const color = [
                    '#e0559a',
                    '#5fb3b3',
                    '#fbd452',
                    '#8f67b8',
                    '#f0822e',
                    '#7ab86a',
                ][i % 6];
                inked.cyl(
                    0.13,
                    0.13,
                    1.3 + (i % 3) * 0.16,
                    color,
                    i * 0.3,
                    0,
                    0,
                    { rot: [-0.12, 0, 0] },
                );
                inked.cyl(
                    0.05,
                    0.05,
                    0.06,
                    WOOD,
                    i * 0.3,
                    1.3 + (i % 3) * 0.16,
                    -0.16,
                );
            }
        },
        boxes: [[-0.15, n * 0.3 - 0.15, -0.3, 0.16, 1.4]],
    });

/* Goods in a heap, for when nobody has to climb it. */

export const heap = (area: Area): Placed =>
    own(
        middle(area),
        {
            draw({ inked, random }) {
                const [w, d] = size(area);
                const colors = [
                    '#c98d55',
                    '#5f9f6a',
                    '#d96a5a',
                    '#5c8fc0',
                    '#e0b45a',
                    '#a982cf',
                ];
                for (let level = 0; level < 5; level++) {
                    const k = 1 - level * 0.19;
                    const n = Math.max(1, Math.round((w * k) / 1.5));
                    for (let i = 0; i < n; i++)
                        for (let j = 0; j < Math.ceil((d * k) / 1.9); j++)
                            drawCrate(
                                inked,
                                (i + 0.5) * ((w * k) / n) -
                                    (w * k) / 2 +
                                    random(-0.1, 0.1),
                                level * 1.15,
                                (j + 0.5) * 1.8 - (d * k) / 2 - level * 0.2,
                                random(1.1, 1.5),
                                1.15,
                                random(1.2, 1.6),
                                colors[Math.floor(random(0, 6))],
                            );
                }
                apple(inked, 0, 5.75, -0.8, 1.2);
            },
            boxes: [around(area, 5.5)],
        },
        11,
    );

/** Some slabs are paler than others. */
export const slabs = (
    [x0, x1, z0, z1]: Area,
    colors: readonly [string, string] = ['#eadff2', '#cdbbe0'],
    y = 0.001,
): Placed =>
    drawn(
        ({ ticks, random }) => {
            for (let z = z0 + 0.6; z < z1 - 0.8; z += 0.85)
                for (let x = x0 + random(0, 3); x < x1 - 2; x += random(2, 6)) {
                    const w = random(0.8, 1.6);
                    ticks.box(
                        w,
                        0.002,
                        0.8,
                        colors[Number(random() > 0.5)],
                        x + w / 2,
                        y,
                        z + 0.42,
                    );
                }
        },
        [0, 0],
        Math.round(x0 + 5),
    );
export const rug = (
    x: number,
    z: number,
    w: number,
    d: number,
    color: string,
): Placed =>
    drawn(
        ({ inked, ticks }) => {
            inked.box(w, 0.025, d, color, 0, 0, 0);
            ticks.box(w - 0.3, 0.004, d - 0.3, WHITE, 0, 0.026, 0);
            ticks.box(w - 0.42, 0.006, d - 0.42, color, 0, 0.026, 0);
            for (let i = 0; i < 5; i++)
                ticks.box(
                    0.22,
                    0.004,
                    0.22,
                    WHITE,
                    ((i - 2) * (w - 1)) / 4,
                    0.034,
                    0,
                    { rot: [0, Math.PI / 4, 0] },
                );
        },
        [x, z],
    );

/* Outside */

export const palm = (x: number, z: number, s = 1): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.tube(
                [
                    [0, 0, 0],
                    [0.15 * s, 1.6 * s, 0],
                    [0.5 * s, 3.3 * s, 0],
                ],
                0.14 * s,
                DARK_WOOD,
            );
            const id = newId();
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2;
                inked.add(new SphereGeometry(0.5, 10, 6), LEAF, {
                    pos: [
                        0.5 * s + Math.cos(a) * 0.75 * s,
                        3.25 * s,
                        Math.sin(a) * 0.75 * s,
                    ],
                    scale: [1.7 * s, 0.14 * s, 0.42 * s],
                    rot: [0, -a, -0.35],
                    id,
                });
            }
        },
        circles: [[0, 0, 0.25 * s]],
    });
export const boat = (x: number, z: number, color: string): Placed =>
    drawn(
        ({ inked }) => {
            inked.add(new SphereGeometry(1, 16, 8), color, {
                pos: [0, 0.1, 0],
                scale: [1.9, 0.5, 0.75],
            });
            inked.box(2.2, 0.06, 0.8, '#e0b070', 0, 0.42, 0);
            inked.box(1, 0.7, 0.7, WHITE, -0.3, 0.45, 0);
            inked.box(1.2, 0.08, 0.9, TILE, -0.3, 1.15, 0);
        },
        [x, z],
    );
