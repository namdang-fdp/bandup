import { ConeGeometry, TorusGeometry } from 'three';
import type { Circle, Use } from '../engine/walk';
import { C, createDraw } from './draw';
import { LOOK } from './houses';
import type { Part } from '.';

/** A row of plants, every other one in flower. */
export function pots({ n }: { n: number }): Part {
    const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.42);
    return {
        draw(world) {
            const { pick, plant } = createDraw(world, LOOK);
            const first = world.random() > 0.5 ? 0 : 1;
            xs.forEach((x, i) =>
                plant(
                    x,
                    0,
                    0,
                    world.random(1, 1.5),
                    i % 2 === first
                        ? ''
                        : pick([C.pink, C.sun, C.blush, C.red]),
                ),
            );
        },
        circles: xs.map((x): Circle => [x, 0, 0.2]),
    };
}

export function scooter(): Part {
    return {
        draw: (world) => createDraw(world, LOOK).scooter(),
        circles: [-0.6, -0.2, 0.2, 0.6].map((x): Circle => [x, 0, 0.24]),
    };
}

/** A folding board with one line on it. */
export function menu({ text }: { text: string }): Part {
    return {
        draw({ inked, sign }) {
            for (const side of [-1, 1])
                inked.box(0.62, 0.92, 0.05, C.wood, 0, 0, side * 0.12, {
                    rot: [side * -0.16, 0, 0],
                });
            sign(text, 0.52, 0.6, 0, 0.5, 0.155, {
                rot: [-0.16, 0, 0],
                background: C.ink,
                color: C.sun,
            });
        },
        circles: [[0, 0, 0.3]],
    };
}

const SQUARE = 0.62;

/** Six squares chalked on the road. The first is where it stands, the last furthest from its front. */
export function hopscotch(): Part {
    const squares = [0, 1, 2, 3, 4, 5].map((note): Use => ({
        kind: 'tile',
        note,
        x: note % 2 ? 0.05 : -0.05,
        z: -note * SQUARE,
        face: Math.PI,
    }));
    return {
        draw({ sign }) {
            squares.forEach(({ x, z }, i) =>
                sign(String(i + 1), 0.56, 0.56, x, 0.01, z, {
                    rot: [-Math.PI / 2, 0, 0],
                    background: i === 5 ? C.sun : i % 2 ? C.blush : C.paper,
                }),
            );
        },
        uses: squares,
    };
}

/** Hangs from the wall behind it. */
export function lamp(): Part {
    return {
        draw(world) {
            const { inked, glow } = world;
            inked.box(0.06, 0.06, 0.5, C.ink, 0, 3.3, 0.25);
            inked.add(new ConeGeometry(0.2, 0.18, 10), C.teal, {
                pos: [0, 3.25, 0.5],
            });
            glow.cyl(0.1, 0.1, 0.05, C.glassLit, 0, 3.12, 0.5);
            createDraw(world, LOOK).shine(0, 0.03, 0.9, 1.6, 1.3);
        },
    };
}

/** How far from its spot something ends. */
type Span = { to: readonly [x: number, z: number]; h: number };

/** Power lines, each hanging its own way. */
export function wires({ to: [x, z], h, n = 4 }: Span & { n?: number }): Part {
    return {
        draw({ inked, random }) {
            for (let i = 0; i < n; i++) {
                const y = h - (i % 2) * 0.4;
                const side = (i - (n - 1) / 2) * 0.3;
                inked.tube(
                    [
                        [side, y, 0],
                        [x / 2 + side, y - random(0.5, 1), z / 2],
                        [x + side, y, z],
                    ],
                    0.018,
                    C.ink,
                );
            }
        },
    };
}

export function lights({
    to: [x, z],
    h,
    sag = 0.6,
    pool,
    ground = 0,
}: Span & {
    sag?: number;
    /** Light on the ground under the middle. */
    pool?: boolean;
    /** How high that ground is. */
    ground?: number;
}): Part {
    return {
        draw(world) {
            const { bulbs, shine } = createDraw(world, LOOK);
            bulbs([0, h, 0], [x, h, z], 14, sag);
            if (pool) shine(x / 2, ground + 0.03, z / 2, 2.6, 1.4);
        },
    };
}

/** An advert stamped on a patch of old paint. */
export function stencil({ text, w }: { text: string; w: number }): Part {
    return {
        draw: ({ sign }) =>
            sign(text, w, w * 0.2, 0, 1.4, 0.03, {
                background: C.butter,
                color: C.blue,
            }),
    };
}

/** What the ward wants everyone to know. */
export function notices({ w }: { w: number }): Part {
    return {
        draw(world) {
            const { inked, ticks, random, sign } = world;
            const { pick } = createDraw(world, LOOK);
            inked.box(w, 1.25, 0.06, C.wood, 0, 0.75, 0);
            inked.box(w - 0.14, 0.78, 0.03, C.sage, 0, 0.82, 0.04);
            inked.box(w + 0.16, 0.06, 0.2, C.clay, 0, 2, 0.06, {
                rot: [0.25, 0, 0],
            });
            sign('tổ dân phố', w * 0.6, 0.26, 0, 1.8, 0.04, {
                background: C.wood,
                color: C.cream,
            });
            const step = (w - 0.3) / 6;
            for (let i = 0; i < 6; i++) {
                const x = (i - 2.5) * step;
                const h = random(0.24, 0.4);
                const y = i % 2 ? random(0.86, 0.92) : random(1.08, 1.16);
                const tilt = { rot: [0, 0, random(-0.08, 0.08)] } as const;
                const paper = pick([C.paper, C.butter, C.blush]);
                inked.box(step * 0.9, h, 0.012, paper, x, y, 0.065, tilt);
                for (let line = 0.07; line < h - 0.04; line += 0.06)
                    ticks.box(
                        step * random(0.4, 0.65),
                        0.014,
                        0.01,
                        C.ink,
                        x,
                        y + line,
                        0.075,
                        tilt,
                    );
            }
        },
    };
}

/** Somebody sleeps here, but not now. */
export function basket(): Part {
    return {
        draw({ inked }) {
            inked.cyl(0.3, 0.24, 0.16, C.wood, 0, 0, 0, { sides: 14 });
            inked.add(new TorusGeometry(0.29, 0.045, 6, 18), C.butter, {
                pos: [0, 0.17, 0],
                rot: [Math.PI / 2, 0, 0],
            });
            inked.blob(0.25, C.blush, 0, 0.14, 0, {
                scale: [1, 0.35, 1],
                facets: 2,
            });
        },
        circles: [[0, 0, 0.3]],
    };
}
