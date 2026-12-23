import * as THREE from 'three';
import { newId } from '../engine/batch';
import { C as base } from '../engine/palette';
import type { World } from '../engine/world';

export const C = {
    ...base,
    red: '#d9534f',
    sage: '#9dc3a0',
    sky: '#a9cbe0',
    glass: '#5a4a68',
    steel: '#d5d3dd',
    indigo: '#6f74c9',
    rose: '#e9a9bd',
    plaster: '#f3d3cc',
};

type Shop = (w: number) => void;
export type House = {
    w: number;
    d?: number;
    floors: number;
    wall: string;
    trim: string;
    shutter?: string;
    roof: 'gable' | 'flat';
    shop: Shop;
    flower: string;
    /** Which side walls anyone can see: 1 is right. */
    sides?: readonly (-1 | 1)[];
    /** False for a plain front above the ground floor. */
    balcony?: boolean;
};

export type Look = {
    /** Height of the ground floor. */
    ground: number;
    /** Shop names hang in front of the balcony, or lie flat on the wall. */
    boards: 'balcony' | 'wall';
    /** For a street with many plants. */
    fewFacets?: boolean;
};

/** How things look, shared by the hill and the alley. It knows nothing of what blocks a walker. */
export function createDraw(world: World, { ground, boards, fewFacets }: Look) {
    const { inked: b, glow, ticks: t, random: rnd, sign } = world;
    const leaves = (r: number) =>
        fewFacets ? { facets: r > 0.5 ? 3 : 1 } : {};
    const pick = <T>(list: readonly T[]) =>
        list[Math.floor(rnd(0, list.length))];

    /** Light on the ground: `w` to each side of `x`, `reach` before and behind `z`. */
    const shine = (x: number, y: number, z: number, w: number, reach: number) =>
        world.pools.add(new THREE.CircleGeometry(1, 32), C.glassLit, {
            pos: [x, y, z],
            rot: [-Math.PI / 2, 0, 0],
            scale: [w, reach, 1],
        });
    const strokes = (
        n: number,
        x0: number,
        x1: number,
        y0: number,
        y1: number,
        z: number,
    ) => {
        for (let i = 0; i < n; i++) {
            const x = rnd(x0, x1);
            const y = rnd(y0, y1);
            const w = rnd(0.1, 0.24);
            t.box(w, 0.022, 0.01, C.ink, x, y, z);
            if (rnd() > 0.5)
                t.box(w * 0.6, 0.022, 0.01, C.ink, x + 0.05, y - 0.09, z);
        }
    };
    const plant = (x: number, y: number, z: number, s = 1, flower = '') => {
        b.cyl(
            0.15 * s,
            0.11 * s,
            0.24 * s,
            pick([C.clay, C.cream, C.teal]),
            x,
            y,
            z,
        );
        b.blob(0.2 * s, C.leaf, x, y + 0.38 * s, z, leaves(0.2 * s));
        b.blob(
            0.14 * s,
            C.leafDark,
            x + 0.1 * s,
            y + 0.3 * s,
            z + 0.08 * s,
            leaves(0.14 * s),
        );
        if (flower)
            for (let i = 0; i < 3; i++)
                b.blob(
                    0.055 * s,
                    flower,
                    x + rnd(-0.14, 0.14) * s,
                    y + rnd(0.42, 0.56) * s,
                    z + rnd(0.05, 0.16) * s,
                    leaves(0.055 * s),
                );
    };
    const stool = (x: number, y: number, z: number, c: string) => {
        b.cyl(0.17, 0.23, 0.34, c, x, y, z, { sides: 8 });
        b.cyl(0.19, 0.19, 0.05, c, x, y + 0.34, z, { sides: 8 });
    };
    const table = (x: number, y: number, z: number) => {
        b.cyl(0.42, 0.42, 0.06, C.cream, x, y + 0.6, z, { sides: 18 });
        b.cyl(0.05, 0.05, 0.6, C.glass, x, y, z);
        b.cyl(0.075, 0.06, 0.2, C.wood, x - 0.12, y + 0.66, z + 0.08);
        b.cyl(0.075, 0.06, 0.2, C.sun, x + 0.16, y + 0.66, z - 0.06);
    };
    const tree = (x: number, y: number, z: number, s = 1, blossom = false) => {
        const [c1, c2] = blossom ? [C.blush, C.pink] : [C.leaf, C.leafDark];
        b.at(x, y, z, 0, () => {
            b.tube(
                [
                    [0, 0, 0],
                    [0.1 * s, 1.1 * s, 0],
                    [-0.05 * s, 2.2 * s, 0],
                    [0.2 * s, 3 * s, 0],
                ],
                0.15 * s,
                C.wood,
            );
            b.cyl(0.5 * s, 0.55 * s, 0.14, C.cream, 0, 0, 0, { sides: 8 });
            for (const [dx, dy, dz, r, c] of [
                [0.1, 3.8, 0, 1.05, c1],
                [-0.65, 3.4, 0.2, 0.75, c2],
                [0.85, 3.4, 0.3, 0.7, c1],
                [0.25, 3.15, 0.75, 0.6, c2],
                [0.4, 4.6, -0.2, 0.7, c1],
            ] as const)
                b.blob(r * s, c, dx * s, dy * s, dz * s, leaves(r * s));
        });
    };
    const awning = (
        w: number,
        y: number,
        z: number,
        depth: number,
        c1: string,
        c2: string,
    ) => {
        const n = Math.round(w / 0.34);
        for (let i = 0; i < n; i++) {
            const x = -w / 2 + (i + 0.5) * (w / n);
            const c = i % 2 ? c1 : c2;
            b.box(w / n, 0.05, depth, c, x, y, z + depth / 2, {
                rot: [0.42, 0, 0],
            });
            b.box(
                w / n,
                0.2,
                0.04,
                c,
                x,
                y - depth * 0.2 - 0.2,
                z + depth * 0.955,
            );
        }
    };
    const windowAt = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        shutter?: string,
        lit?: boolean,
    ) => {
        b.box(w + 0.16, h + 0.16, 0.08, C.cream, x, y - 0.08, z);
        (lit ? glow : b).box(
            w,
            h,
            0.04,
            lit ? C.glassLit : C.glass,
            x,
            y,
            z + 0.05,
        );
        b.box(0.05, h, 0.05, C.cream, x, y, z + 0.07);
        b.box(w, 0.05, 0.05, C.cream, x, y + h * 0.62, z + 0.07);
        if (shutter)
            for (const s of [-1, 1])
                b.box(
                    w * 0.46,
                    h,
                    0.05,
                    shutter,
                    x + s * w * 0.76,
                    y,
                    z + 0.1,
                    {
                        rot: [0, s * 0.35, 0],
                    },
                );
        b.box(w + 0.3, 0.07, 0.2, C.cream, x, y - 0.15, z + 0.08);
    };
    const balcony = (
        w: number,
        y: number,
        z: number,
        rail: string,
        flower: string,
    ) => {
        b.box(w, 0.12, 0.75, C.cream, 0, y, z + 0.37);
        b.box(w, 0.07, 0.07, rail, 0, y + 0.72, z + 0.7);
        const id = newId();
        for (let i = 0; i <= w / 0.24; i++)
            b.box(
                0.035,
                0.62,
                0.035,
                rail,
                -w / 2 + 0.04 + i * 0.236,
                y + 0.12,
                z + 0.7,
                { id },
            );
        plant(-w / 2 + 0.3, y + 0.12, z + 0.4, 1.1, flower);
        plant(w / 2 - 0.3, y + 0.12, z + 0.38, 0.85);
    };
    const gable = (
        w: number,
        d: number,
        y: number,
        h: number,
        color: string,
        wall: string,
    ) => {
        const shape = new THREE.Shape([
            new THREE.Vector2(-w / 2, 0),
            new THREE.Vector2(w / 2, 0),
            new THREE.Vector2(0, h),
        ]);
        b.add(
            new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }),
            wall,
            { pos: [0, y, -d] },
        );
        const a = Math.atan2(h, w / 2);
        const len = Math.hypot(h, w / 2) + 0.3;
        for (const s of [-1, 1])
            for (let i = 0; i < 4; i++) {
                const off = ((i + 0.5) / 4) * len;
                b.box(
                    len / 4 + 0.03,
                    0.1,
                    d + 0.4,
                    color,
                    s * Math.cos(a) * off,
                    y + h - Math.sin(a) * off,
                    -d / 2,
                    { rot: [0, 0, -s * a] },
                );
            }
        b.box(0.2, 0.14, d + 0.46, color, 0, y + h, -d / 2);
    };
    const board = (
        text: string,
        w: number,
        h: number,
        bg: string,
        fg: string,
    ) => {
        const [z, tilt] = boards === 'wall' ? [0.06, 0] : [0.84, 0.06];
        b.box(w, h, 0.08, bg, 0, 2.3, z, { rot: [tilt, 0, 0] });
        sign(text, w * 0.94, h * 0.86, 0, 2.3 + h / 2, z + 0.055, {
            rot: [tilt, 0, 0],
            background: bg,
            color: fg,
        });
    };

    const shops = {
        banhMi: (w: number) => {
            glow.box(w * 0.88, 1.85, 0.06, C.glassLit, 0, 0.1, 0.02);
            board('bánh mì Cô Ba', w * 0.8, 0.56, C.red, C.paper);
            awning(w * 0.96, 1.86, 0.1, 0.95, C.red, C.cream);
            for (let i = 0; i < 3; i++)
                b.box(w * 0.7, 0.05, 0.1, C.wood, 0, 0.95 + i * 0.32, 0.08);
            for (let i = 0; i < 9; i++)
                b.cyl(
                    0.05,
                    0.05,
                    0.26,
                    C.clay,
                    -w * 0.3 + i * 0.255,
                    1 + (i % 3) * 0.32,
                    0.12,
                    { sides: 8 },
                );
            b.box(w * 0.62, 0.8, 0.55, C.teal, w * 0.1, 0, 0.6);
            b.box(w * 0.66, 0.07, 0.62, C.cream, w * 0.1, 0.8, 0.6);
            for (let i = 0; i < 7; i++)
                b.add(
                    new THREE.CapsuleGeometry(0.085, 0.34, 4, 10),
                    pick([C.clay, C.wood, C.butter]),
                    {
                        pos: [w * 0.1 - 0.75 + i * 0.25, 0.96, 0.6],
                        rot: [Math.PI / 2 - 0.15, 0, rnd(-0.2, 0.2)],
                    },
                );
        },
        cafe: (w: number) => {
            b.box(w * 0.88, 1.75, 0.08, C.cream, 0, 0.02, 0.02);
            glow.box(w * 0.5, 1.15, 0.05, C.glassLit, -w * 0.15, 0.62, 0.06);
            b.box(0.05, 1.15, 0.06, C.cream, -w * 0.15, 0.62, 0.08);
            b.box(0.72, 1.55, 0.07, C.teal, w * 0.28, 0.03, 0.06);
            b.box(0.46, 0.8, 0.05, C.glass, w * 0.28, 0.65, 0.1);
            b.box(w * 0.56, 0.08, 0.3, C.wood, -w * 0.15, 0.52, 0.14);
            for (let i = 0; i < 4; i++)
                b.cyl(
                    0.07,
                    0.055,
                    0.17,
                    pick([C.pink, C.sun, C.teal]),
                    -w * 0.15 - 0.5 + i * 0.32,
                    0.6,
                    0.18,
                );
            board('cà phê Mây', w * 0.74, 0.62, C.teal, C.cream);
            awning(w * 0.96, 1.86, 0.1, 1.05, C.teal, C.cream);
        },
        books: (w: number) => {
            b.box(w * 0.9, 1.8, 0.08, C.pink, 0, 0, 0.02);
            glow.box(w * 0.5, 1.25, 0.05, C.glassLit, w * 0.16, 0.45, 0.06);
            for (let r = 0; r < 2; r++) {
                b.box(
                    w * 0.5,
                    0.05,
                    0.12,
                    C.wood,
                    w * 0.16,
                    0.5 + r * 0.55,
                    0.1,
                );
                for (let x = -w * 0.07; x < w * 0.38; x += 0.115)
                    b.box(
                        0.09,
                        rnd(0.26, 0.42),
                        0.1,
                        pick([C.teal, C.sun, C.red, C.blue, C.sage, C.cream]),
                        x,
                        0.55 + r * 0.55,
                        0.11,
                        { rot: [0, 0, rnd(-0.06, 0.06)] },
                    );
            }
            b.box(0.7, 1.6, 0.07, C.cream, -w * 0.27, 0.02, 0.06);
            b.box(0.44, 0.9, 0.05, C.glass, -w * 0.27, 0.55, 0.1);
            board('Dog-Ear Books', w * 0.78, 0.6, C.sun, C.ink);
            awning(w * 0.96, 1.84, 0.1, 0.85, C.pink, C.cream);
            for (const x of [w * 0.02, w * 0.33]) {
                b.box(0.78, 0.42, 0.5, C.wood, x, 0, 0.85);
                for (let i = 0; i < 6; i++)
                    b.box(
                        0.09,
                        0.3,
                        0.36,
                        pick([C.pink, C.teal, C.cream, C.blue, C.red]),
                        x - 0.29 + i * 0.115,
                        0.26,
                        0.85,
                        { rot: [0, 0, rnd(-0.08, 0.08)] },
                    );
            }
        },
        florist: (w: number) => {
            b.box(w * 0.86, 1.8, 0.06, C.glass, 0, 0, 0.02);
            board('tiệm hoa Nắng', w * 0.82, 0.5, C.leafDark, C.cream);
            awning(w * 0.94, 1.84, 0.1, 0.8, C.sun, C.cream);
            for (let s = 0; s < 3; s++) {
                const y = 0.28 * (3 - s);
                b.box(w * 0.8, y, 0.3, C.wood, 0, 0, 0.2 + s * 0.3);
                for (let i = 0; i < 5; i++) {
                    const x = -w * 0.32 + i * w * 0.16;
                    b.cyl(0.1, 0.075, 0.2, C.steel, x, y, 0.2 + s * 0.3, {
                        sides: 9,
                    });
                    b.blob(
                        0.15,
                        pick([C.pink, C.sun, C.blush, C.paper, C.red]),
                        x,
                        y + 0.29,
                        0.2 + s * 0.3,
                        leaves(0.15),
                    );
                }
            }
        },
        /** A front room with a desk and a screen. */
        study: (w: number) => {
            glow.box(w * 0.62, 1.45, 0.05, C.glassLit, -w * 0.08, 0.5, 0.03);
            b.box(w * 0.66, 0.08, 0.3, C.wood, -w * 0.08, 0.92, 0.16);
            b.box(0.72, 0.46, 0.05, C.ink, -w * 0.1, 1.08, 0.16);
            glow.box(0.64, 0.38, 0.03, '#cfe6ff', -w * 0.1, 1.12, 0.19);
            b.cyl(0.03, 0.03, 0.42, C.red, w * 0.13, 1, 0.16);
            b.cyl(0.05, 0.16, 0.16, C.red, w * 0.1, 1.38, 0.18);
            for (const s of [-1, 1])
                b.box(
                    0.07,
                    1.6,
                    0.1,
                    C.cream,
                    -w * 0.08 + s * w * 0.32,
                    0.42,
                    0.08,
                );
            b.box(w * 0.7, 0.08, 0.12, C.cream, -w * 0.08, 1.96, 0.08);
            b.box(w * 0.7, 0.1, 0.2, C.cream, -w * 0.08, 0.36, 0.1);
            b.box(0.62, 1.7, 0.08, C.blue, w * 0.38, 0, 0.04);
            sign('24', 0.3, 0.22, w * 0.38, 1.88, 0.09, {
                background: C.blue,
                color: C.paper,
            });
        },
        home: (w: number) => {
            b.box(w * 0.8, 1.85, 0.06, C.sage, 0, 0, 0.02);
            for (let i = 0; i < 9; i++)
                t.box(
                    0.02,
                    1.8,
                    0.01,
                    C.ink,
                    -w * 0.36 + i * w * 0.09,
                    0.02,
                    0.06,
                );
            b.box(0.24, 0.32, 0.1, C.red, w * 0.43, 1.1, 0.05);
            plant(-w * 0.42, 0, 0.35, 1.5, C.blush);
        },
    };

    /** Origin: middle of the front wall at street level, facing +z. */
    const house = ({
        w,
        d = 2.7,
        floors,
        wall,
        trim,
        shutter,
        roof,
        shop,
        flower,
        sides = [-1, 1],
        balcony: hasBalcony = true,
    }: House) => {
        const fh = 1.95;
        const h = ground + floors * fh;
        b.box(w, h, d, wall, 0, 0, -d / 2);
        b.box(w + 0.02, 0.35, 0.06, trim, 0, 0, 0.02);
        b.box(w + 0.1, 0.13, 0.16, C.cream, 0, ground, 0.05);
        shop(w);
        for (let f = 0; f < floors; f++) {
            const y = ground + f * fh;
            if (hasBalcony && f % 2 === 0)
                balcony(w - 0.25, y + 0.05, 0, trim, flower);
            const n = w > 3.2 ? 2 : 1;
            for (let i = 0; i < n; i++)
                windowAt(
                    n === 1 ? 0 : (i - 0.5) * w * 0.5,
                    y + 0.62,
                    0.02,
                    n === 1 ? 0.95 : 0.66,
                    1,
                    shutter,
                    rnd() > 0.45,
                );
            strokes(5, -w / 2 + 0.15, w / 2 - 0.3, y + 0.3, y + 1.8, 0.01);
        }
        for (const s of sides)
            b.at((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => {
                for (let f = 0; f <= floors; f++) {
                    // A taller ground floor lifts what is above it.
                    const y = 1.1 + f * fh + (f && ground - 2.35);
                    windowAt(s * -0.45, y, 0.02, 0.5, 0.62, undefined, f === 1);
                    strokes(
                        6,
                        -d / 2 + 0.2,
                        d / 2 - 0.4,
                        y - 0.6,
                        y + 1.1,
                        0.012,
                    );
                }
            });
        if (roof === 'gable') gable(w, d, h, 1.15, C.clay, wall);
        else {
            b.box(w + 0.16, 0.16, d + 0.16, C.cream, 0, h, -d / 2);
            b.box(w, 0.42, 0.12, wall, 0, h + 0.16, -0.06);
            b.box(w + 0.1, 0.1, 0.22, trim, 0, h + 0.58, -0.06);
            b.add(new THREE.CylinderGeometry(0.34, 0.34, 1, 16), C.steel, {
                pos: [-w * 0.18, h + 0.88, -d * 0.55],
                rot: [0, 0, Math.PI / 2],
            });
            for (const dx of [-0.25, 0.25])
                b.box(
                    0.07,
                    0.4,
                    0.5,
                    C.glass,
                    -w * 0.18 + dx,
                    h + 0.16,
                    -d * 0.55,
                );
            plant(w * 0.3, h + 0.16, -0.5, 1.3, flower);
        }
    };
    const scooter = () => {
        for (const x of [-0.58, 0.58]) {
            b.add(new THREE.TorusGeometry(0.25, 0.075, 8, 20), C.ink, {
                pos: [x, 0.32, 0],
            });
            b.cyl(0.12, 0.12, 0.08, C.steel, x, 0.28, 0, {
                rot: [Math.PI / 2, 0, 0],
            });
        }
        b.blob(0.3, C.pink, -0.42, 0.62, 0, { scale: [1.5, 0.85, 0.75] });
        b.box(0.6, 0.1, 0.28, C.pink, 0.08, 0.34, 0);
        b.box(0.1, 0.72, 0.4, C.pink, 0.46, 0.36, 0, { rot: [0, 0, 0.28] });
        b.box(0.82, 0.13, 0.27, C.wood, -0.36, 0.86, 0);
        b.tube(
            [
                [0.4, 0.95, 0],
                [0.34, 1.2, 0],
                [0.32, 1.24, 0],
            ],
            0.04,
            C.ink,
        );
        b.tube(
            [
                [0.22, 1.24, -0.32],
                [0.34, 1.26, 0],
                [0.22, 1.24, 0.32],
            ],
            0.035,
            C.ink,
        );
        b.blob(0.11, C.sun, 0.45, 1.16, 0);
    };
    const cat = () => {
        const id = newId();
        b.blob(0.24, C.clay, 0, 0.2, 0, { scale: [1.35, 0.85, 0.9], id });
        b.blob(0.17, C.clay, 0.33, 0.27, 0.05);
        for (const z of [-0.05, 0.15])
            b.add(new THREE.ConeGeometry(0.06, 0.13, 4), C.clay, {
                pos: [0.34, 0.45, z],
            });
        b.tube(
            [
                [-0.3, 0.12, 0],
                [-0.35, 0.1, 0.22],
                [-0.05, 0.08, 0.3],
            ],
            0.05,
            C.cream,
        );
    };
    /** Bulbs on a sagging wire. */
    const bulbs = (
        from: [number, number, number],
        to: [number, number, number],
        n: number,
        sag = 0.7,
    ) => {
        const a = new THREE.Vector3(...from);
        const z = new THREE.Vector3(...to);
        const round = fewFacets ? [6, 4] : [10, 8];
        const at = (k: number) => {
            const v = a.clone().lerp(z, k);
            v.y -= Math.sin(k * Math.PI) * sag;
            return v;
        };
        b.tube(
            [0, 0.2, 0.4, 0.6, 0.8, 1].map(
                (k) => at(k).toArray() as [number, number, number],
            ),
            0.014,
            C.ink,
        );
        for (let i = 1; i < n; i++) {
            const v = at(i / n);
            glow.add(new THREE.SphereGeometry(0.085, ...round), C.glassLit, {
                pos: [v.x, v.y - 0.1, v.z],
            });
        }
    };
    const pole = (x: number, y: number, z: number, h: number) => {
        b.cyl(0.09, 0.13, h, C.steel, x, y, z, { sides: 9 });
        b.box(1.3, 0.1, 0.1, C.wood, x, y + h - 0.5, z);
        b.box(0.36, 0.5, 0.28, C.steel, x, y + h - 2, z + 0.2);
    };

    return {
        pick,
        shine,
        strokes,
        plant,
        stool,
        table,
        tree,
        windowAt,
        house,
        shops,
        scooter,
        cat,
        bulbs,
        pole,
    };
}
