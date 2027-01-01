/** What people have put into the forest, and its ground. Each has its front to the south. */
import {
    BufferAttribute,
    BufferGeometry,
    CircleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    Vector3,
    CatmullRomCurve3,
} from 'three';
import { newId } from '@/features/town/engine/batch';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { C, createDraw } from '@/features/town/kit/draw';
import { LOOK } from '@/features/town/kit/houses';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { BARK } from './plants';

export const GRASS = '#86b573';
export const GRASS_DARK = '#4f8560';
export const SAND = '#dcb78d';
export const WATER = '#5aa7c4';
export const WOOD = '#b87a52';
export const WOOD_DARK = '#8a5a3c';
export const STONE = '#a79cb9';
export const WHITE = '#fff4e6';

/** The ground of an area, with tufts of grass. */
export const lawn = (area: Area, color = GRASS): Placed[] => [
    ground(...area, { color }),
    tufts(area),
];
export const tufts = ([x0, x1, z0, z1]: Area, color = '#6a9c60'): Placed =>
    drawn(
        ({ ticks, random }) => {
            for (let i = 0; i < (x1 - x0) * (z1 - z0) * 0.55; i++) {
                const [x, z] = [random(x0, x1), random(z0, z1)];
                for (const side of [-1, 0, 1])
                    ticks.box(
                        0.022,
                        0.11,
                        0.022,
                        color,
                        x + side * 0.05,
                        0,
                        z,
                        { rot: [0, 0, side * -0.4] },
                    );
            }
        },
        [0, 0],
        Math.round(x0 * 3 + z0),
    );

/** A flat strip along a way, as wide as `w`, with an edge that no ruler has drawn. */
function strip(points: readonly (readonly [number, number])[], w: number) {
    const curve = new CatmullRomCurve3(
        points.map(([x, z]) => new Vector3(x, 0, z)),
    );
    const n = Math.max(6, Math.round(curve.getLength() / 0.5));
    const at: number[] = [];
    const rows = Array.from({ length: n + 1 }, (_, i) => {
        const p = curve.getPointAt(i / n);
        const t = curve.getTangentAt(i / n);
        const wide =
            (w / 2) *
            (1 + 0.12 * Math.sin(i * 1.3) + 0.08 * Math.sin(i * 2.9 + 1)) *
            // Round at both ends
            Math.min(1, Math.sqrt((Math.min(i, n - i) + 0.15) / 1.6));
        return [
            [p.x + t.z * wide, p.z - t.x * wide],
            [p.x - t.z * wide, p.z + t.x * wide],
        ];
    });
    for (let i = 0; i < n; i++) {
        const [[a, b], [c, d]] = [rows[i], rows[i + 1]];
        for (const [x, z] of [a, b, c, b, d, c]) at.push(x, 0, z);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(at), 3),
    );
    const up = new Float32Array(at.length);
    for (let i = 1; i < up.length; i += 3) up[i] = 1;
    geometry.setAttribute('normal', new BufferAttribute(up, 3));
    return geometry;
}
/** A way of sand. It has no line around it, so several run into each other. */
export const trail = (
    points: readonly (readonly [number, number])[],
    w = 1.7,
    { color = SAND, y = 0.012 } = {},
): Placed => {
    const [x, z] = points[0];
    return drawn(
        ({ inked, ticks, random }) => {
            inked.add(
                strip(
                    points.map(([a, b]) => [a - x, b - z]),
                    w,
                ),
                color,
                { pos: [0, y, 0], id: 0 },
            );
            for (const [a, b] of points)
                for (let i = 0; i < 3; i++)
                    ticks.cyl(
                        0.07,
                        0.07,
                        0.004,
                        '#bd9471',
                        a - x + random(-0.5, 0.5) * w * 0.7,
                        y + 0.002,
                        b - z + random(-0.5, 0.5) * w * 0.7,
                        { sides: 7, scale: [random(0.6, 1.6), 1, 0.7] },
                    );
        },
        [x, z],
        Math.round(x + z),
    );
};
/** A clearing of sand. */
export const patch = (
    x: number,
    z: number,
    rx: number,
    rz: number,
    color = SAND,
    y = 0.01,
): Placed =>
    drawn(
        ({ inked }) => {
            inked.add(new CircleGeometry(1, 28), color, {
                pos: [0, y, 0],
                rot: [-Math.PI / 2, 0, 0],
                scale: [rx, rz, 1],
                id: 0,
            });
        },
        [x, z],
    );

/** Deep enough to see that it is water. `low` is how far it lies below the grass. */
export const river = ([x0, x1, z0, z1]: Area, low = 0.45): Placed[] => [
    ground(x0, x1, z0, z1, {
        h: -low - 0.3,
        color: '#3f7f9c',
        walkable: false,
    }),
    // The banks
    drawn(
        ({ inked, random }) => {
            for (const [z, side] of [
                [z0, 1],
                [z1, -1],
            ])
                for (let x = x0; x < x1; x += 1.1) {
                    inked.box(
                        1.16,
                        low + 0.3,
                        0.24,
                        '#8d7460',
                        x,
                        -low - 0.3,
                        z + side * 0.1,
                        {
                            rot: [0, random(-0.1, 0.1), 0],
                        },
                    );
                    if (random() < 0.5)
                        inked.blob(
                            random(0.14, 0.26),
                            STONE,
                            x + random(-0.4, 0.4),
                            -low * 0.6,
                            z + side * 0.34,
                            { facets: 1 },
                        );
                }
        },
        [0, 0],
        Math.round(z0),
    ),
];

/** White posts and a rail, along `x` or along `z`. */
export const fence = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    color = WHITE,
): Placed =>
    drawn(
        ({ inked }) => {
            const long = Math.hypot(x1 - x0, z1 - z0);
            const n = Math.max(1, Math.round(long / 1.3));
            const turn = -Math.atan2(z1 - z0, x1 - x0);
            for (let i = 0; i <= n; i++)
                inked.cyl(
                    0.07,
                    0.08,
                    0.56,
                    color,
                    ((x1 - x0) * i) / n,
                    0,
                    ((z1 - z0) * i) / n,
                    { sides: 7 },
                );
            inked.box(
                long,
                0.09,
                0.07,
                color,
                (x1 - x0) / 2,
                0.34,
                (z1 - z0) / 2,
                {
                    rot: [0, turn, 0],
                },
            );
        },
        [x0, z0],
    );

/** A board with a red roof, as at every gate of a park. The words are laid over it. */
export const board = (x: number, z: number, w = 2.2, h = 1.2): Placed =>
    own([x, z], {
        draw({ inked, ticks }) {
            for (const side of [-1, 1])
                inked.cyl(0.07, 0.09, 1.9, WOOD_DARK, side * (w / 2), 0, 0, {
                    sides: 8,
                });
            inked.box(w, h, 0.1, '#e9bf8c', 0, 0.55, 0);
            for (let y = 0.85; y < h + 0.5; y += 0.3)
                ticks.box(w - 0.1, 0.014, 0.01, '#b98a5c', 0, y, 0.055);
            for (const side of [-1, 1])
                inked.box(w + 0.5, 0.08, 0.5, '#c9584c', 0, 1.9, side * 0.2, {
                    rot: [side * 0.5, 0, 0],
                });
        },
        boxes: [[-w / 2 - 0.1, w / 2 + 0.1, -0.15, 0.15, 1.9]],
    });

/** Two posts and a beam with a lantern and leaves: a way begins here. */
export function drawGate({ inked, glow, pools }: World, w = 2) {
    for (const side of [-1, 1]) {
        inked.box(0.34, 2.3, 0.34, STONE, side * (w / 2 + 0.15), 0, 0);
        inked.box(0.46, 0.18, 0.46, '#8d82a3', side * (w / 2 + 0.15), 0, 0);
        inked.blob(0.26, '#5f9e6e', side * (w / 2 + 0.1), 2.5, 0.1, {
            facets: 2,
        });
        inked.blob(0.1, '#d6578c', side * (w / 2 + 0.2), 2.6, 0.3, {
            facets: 1,
        });
    }
    inked.box(w + 1, 0.26, 0.4, '#b9adc9', 0, 2.3, 0);
    inked.box(0.04, 0.2, 0.04, C.ink, 0, 2.12, 0);
    glow.box(0.2, 0.26, 0.2, '#ffd98a', 0, 1.86, 0);
    inked.add(new ConeGeometry(0.2, 0.12, 4), C.ink, {
        pos: [0, 2.16, 0],
        rot: [0, Math.PI / 4, 0],
    });
    pools.add(new CircleGeometry(1, 24), C.glassLit, {
        pos: [0, 0.03, 0.3],
        rot: [-Math.PI / 2, 0, 0],
        scale: [1, 0.8, 1],
    });
}
export const gate = (x: number, z: number, w = 2): Placed => {
    const side = w / 2 + 0.15;
    return own([x, z], {
        draw: (world) => drawGate(world, w),
        boxes: [
            [-side - 0.17, -side + 0.17, -0.17, 0.17, 2.3],
            [side - 0.17, side + 0.17, -0.17, 0.17, 2.3],
            // The beam is over your head, but it may hide you.
            [-side, side, -0.2, 0.2, 2.6, 1.9],
        ],
    });
};

/** A lantern on a wooden post. */
export const post = (x: number, z: number): Placed =>
    own([x, z], {
        draw(world) {
            const { inked, glow } = world;
            inked.cyl(0.06, 0.08, 1.7, WOOD_DARK, 0, 0, 0, { sides: 7 });
            inked.box(0.5, 0.07, 0.07, WOOD_DARK, 0.18, 1.6, 0);
            glow.box(0.19, 0.24, 0.19, '#ffd98a', 0.36, 1.24, 0);
            inked.add(new ConeGeometry(0.19, 0.11, 4), C.ink, {
                pos: [0.36, 1.53, 0],
                rot: [0, Math.PI / 4, 0],
            });
            createDraw(world, LOOK).shine(0.3, 0.03, 0.3, 1.2, 0.9);
        },
        circles: [[0, 0, 0.1]],
    });

/* At the bus stop */

/** A striped roof, a bench and two lamps, and the small red bus that waits until six. */
export const busStop = (x: number, z: number): Placed =>
    own([x, z], {
        draw(world) {
            const { inked, glow } = world;
            for (const side of [-1, 1]) {
                inked.cyl(0.07, 0.07, 2.1, WOOD_DARK, side * 1.35, 0, 0);
                inked.cyl(0.07, 0.07, 1.9, WOOD_DARK, side * 1.35, 0, 0.9);
                glow.add(new SphereGeometry(0.15, 10, 8), '#ffd98a', {
                    pos: [side * 1.5, 1.6, 0.95],
                });
            }
            for (let i = 0; i < 8; i++)
                inked.box(
                    0.4,
                    0.08,
                    1.7,
                    i % 2 ? WHITE : '#4f9a63',
                    i * 0.4 - 1.4,
                    2.06,
                    0.45,
                    { rot: [0.16, 0, 0] },
                );
            inked.box(2.5, 1.1, 0.08, WOOD, 0, 0.3, -0.02);
            inked.box(2.2, 0.1, 0.42, '#d99a66', 0, 0.42, 0.3);
            for (const side of [-1, 1])
                inked.box(0.1, 0.42, 0.34, WOOD_DARK, side * 0.9, 0, 0.3);
            createDraw(world, LOOK).shine(0, 0.03, 1, 1.7, 1);
        },
        boxes: [[-1.5, 1.5, -0.15, 0.55, 2.1]],
    });
export function drawBus({ inked, glow, ticks }: World) {
    const red = '#d4573f';
    inked.box(3.5, 0.66, 1.5, red, 0, 0.3, 0);
    inked.box(3.5, 0.1, 1.54, WHITE, 0, 0.92, 0);
    inked.box(3.4, 0.68, 1.42, '#fbe9cf', 0, 1.02, 0);
    inked.box(3.2, 0.12, 1.3, WHITE, 0, 1.7, 0);
    for (let i = 0; i < 4; i++)
        glow.box(0.62, 0.44, 0.04, '#bfe0ea', i * 0.78 - 1.3, 1.12, 0.72);
    glow.box(0.04, 0.46, 1.1, '#bfe0ea', 1.71, 1.12, 0);
    for (const x of [-1.1, 1.15]) {
        inked.add(new TorusGeometry(0.24, 0.11, 8, 18), C.ink, {
            pos: [x, 0.33, 0.72],
        });
        inked.cyl(0.13, 0.13, 0.1, C.steel, x, 0.28, 0.76, {
            rot: [Math.PI / 2, 0, 0],
        });
    }
    for (const side of [-1, 1])
        glow.add(new SphereGeometry(0.1, 10, 8), C.sun, {
            pos: [1.76, 0.62, side * 0.5],
        });
    inked.box(0.1, 0.12, 1.5, WHITE, 1.76, 0.3, 0);
    ticks.box(3.3, 0.03, 0.01, WHITE, 0, 0.6, 0.76);
    // Somebody's luggage
    inked.box(0.9, 0.24, 0.7, '#b56a3c', -0.5, 1.82, 0);
    inked.cyl(0.13, 0.13, 0.8, '#4f9a8f', 0.6, 1.72, 0, {
        rot: [Math.PI / 2, 0, 0],
    });
}
export const bus = (x: number, z: number): Placed =>
    own([x, z], {
        draw: drawBus,
        boxes: [[-1.85, 1.9, -0.8, 0.85, 1.8]],
    });

/** The wooden house of Ms. Lam, with its red roof. */
export const hut = (x: number, z: number): Placed =>
    own([x, z], {
        draw(world) {
            const { inked, glow, ticks } = world;
            inked.box(5, 0.24, 4, WOOD_DARK, 0, 0, -0.3);
            inked.box(4.4, 2.2, 3, '#d99a66', 0, 0.24, -0.7);
            for (let y = 0.55; y < 2.4; y += 0.3)
                ticks.box(4.3, 0.016, 0.01, '#a8693f', 0, y, 0.81);
            inked.box(0.9, 1.6, 0.1, '#4f8f95', -1.2, 0.24, 0.84);
            inked.blob(0.06, C.sun, -0.9, 1, 0.92, { facets: 1 });
            for (const side of [0.35, 1.5]) {
                inked.box(0.86, 0.86, 0.08, WHITE, side, 0.9, 0.84);
                glow.box(0.7, 0.7, 0.06, '#ffe3a0', side, 0.98, 0.87);
                inked.box(0.05, 0.7, 0.08, WHITE, side, 0.98, 0.88);
            }
            for (const side of [-1, 1]) {
                for (let i = 0; i < 6; i++)
                    inked.box(
                        5.4,
                        0.13,
                        0.52,
                        i % 2 ? '#c9584c' : '#b84a42',
                        0,
                        3.5 - i * 0.26,
                        -0.7 + side * (0.2 + i * 0.4),
                        { rot: [side * 0.58, 0, 0] },
                    );
                // A porch with a rail
                inked.cyl(0.07, 0.07, 1.9, WOOD_DARK, side * 2.35, 0.2, 1.5);
                inked.box(1.2, 0.08, 0.08, WOOD_DARK, side * 1.75, 0.75, 1.55);
            }
            inked.box(0.5, 1.2, 0.5, STONE, 1.5, 2.9, -1.2);
            createDraw(world, LOOK).shine(0.9, 0.27, 1.3, 1.6, 0.5);
        },
        boxes: [[-2.5, 2.5, -2.4, 1.7, 3.6]],
    });

/** A flat stone with moss, to sit next to or to look at. */
export const boulder = (x: number, z: number, r: number, seed = 1): Placed =>
    own(
        [x, z],
        {
            draw({ inked }) {
                inked.blob(r, STONE, 0, r * 0.35, 0, { facets: 1 });
                inked.blob(r * 0.55, '#79a96a', r * 0.1, r * 0.95, -r * 0.1, {
                    facets: 1,
                    scale: [1.3, 0.4, 1.1],
                });
            },
            circles: [[0, 0, r * 0.95]],
        },
        seed,
    );

/** Where a tree was: rings on top, and roots. */
export function drawStump(
    { inked, ticks }: Pick<World, 'inked' | 'ticks'>,
    r: number,
    h: number,
) {
    const id = newId();
    inked.cyl(r, r * 1.18, h, BARK, 0, 0, 0, { sides: 13, id });
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        inked.blob(
            r * 0.36,
            BARK,
            Math.sin(a) * r * 1.1,
            0.05,
            Math.cos(a) * r,
            {
                facets: 1,
                id,
                scale: [1, 0.8, 1],
            },
        );
    }
    inked.cyl(r * 0.94, r * 0.94, 0.04, '#e6bd88', 0, h, 0, { sides: 13 });
    for (const k of [0.7, 0.42, 0.18])
        ticks.add(new TorusGeometry(r * k, 0.012, 4, 22), '#b98a5c', {
            pos: [0, h + 0.045, 0],
            rot: [Math.PI / 2, 0, 0],
        });
}
