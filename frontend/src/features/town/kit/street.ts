import { ConeGeometry, PlaneGeometry, TorusGeometry } from 'three';
import { newId } from '../engine/batch';
import type { World } from '../engine/world';
import { C, createDraw } from './draw';
import { LOOK } from './houses';
import type { Part } from '.';

type FloorOptions = {
    w: number;
    d: number;
    h?: number;
    color?: string;
    /** False for ground you can see but never stand on. */
    walkable?: boolean;
};

export function floor({
    w,
    d,
    h = 0,
    color = C.road,
    walkable = true,
}: FloorOptions): Part {
    return {
        draw({ inked }) {
            // The road shares one id, so its pieces join without a line.
            const id = h > 0 ? newId() : 0;
            if (h) {
                inked.box(w, h + 0.25, d, color, 0, -0.25, 0, { id });
                return;
            }
            // Only the top: sides would show as specks of ink in the joints.
            const cuts = (size: number) => Math.ceil(size / 1.2);
            inked.add(new PlaneGeometry(w, d, cuts(w), cuts(d)), color, {
                rot: [-Math.PI / 2, 0, 0],
                id,
            });
        },
        floors: walkable ? [[-w / 2, w / 2, -d / 2, d / 2, h]] : [],
    };
}

type WallOptions = {
    w: number;
    h?: number;
    color?: string;
    /** Old: moss at its foot, bricks showing and vines over the top, all on the front. */
    look?: 'plain' | 'old';
};

export function wall({
    w,
    h = 2.6,
    look = 'plain',
    color = look === 'old' ? C.plaster : C.cream,
}: WallOptions): Part {
    return {
        draw(world) {
            world.inked.box(w, h, 0.3, color, 0, 0, 0);
            if (look === 'old')
                world.inked.at(0, 0, 0.15, 0, () => drawAge(w, h, world));
        },
        boxes: [[-w / 2, w / 2, -0.15, 0.15, h]],
    };
}

/** What time does to the wall behind it, as on an old one. */
export function age({ w, h }: { w: number; h: number }): Part {
    return { draw: (world) => drawAge(w, h, world) };
}

function drawAge(w: number, h: number, world: World) {
    const { inked, random } = world;
    const { pick, strokes } = createDraw(world, LOOK);
    const side = w / 2 - 0.25;
    const along = (x: number, from: number, to: number) => x + random(from, to);

    strokes(Math.round(w * 4), -side, side - 0.2, 0.3, h - 0.4, 0.012);
    for (let x = -side; x < side; x = along(x, 0.5, 1.4))
        inked.blob(random(0.12, 0.28), pick([C.leaf, C.leafDark]), x, 0, 0, {
            scale: [1.6, 0.6, 0.4],
            facets: 1,
        });
    for (let x = along(-side, 0.2, 1.5); x < side - 0.4; x = along(x, 2, 3.6)) {
        const y = random(0.5, 1.5);
        for (let row = 0; row < 3; row++)
            for (let i = 0; i < 2 + (row % 2); i++)
                inked.box(
                    0.2,
                    0.075,
                    0.02,
                    C.clay,
                    x + i * 0.23 - (row % 2) * 0.12,
                    y + row * 0.1,
                    0.005,
                );
    }
    for (let x = along(-side, 0, 0.6); x < side; x = along(x, 0.5, 1.5)) {
        // One id for each shade, so ink runs around the leaves and not over them.
        const shades = [C.leaf, C.leafDark].map((color) => ({
            color,
            id: newId(),
        }));
        const leaf = (x: number, y: number, z: number, r: number) =>
            inked.blob(r, pick(shades).color, x, y, z, {
                scale: [1, 0.8, 0.5],
                rot: [0, 0, random(-0.8, 0.8)],
                facets: 0,
            });
        for (let i = 0; i < 5; i++)
            leaf(along(x, -0.3, 0.3), h - random(0.08, 0.22), 0, 0.17);
        const long = random(0.3, 1.7);
        let hang = x;
        for (let down = 0; down < long; down += 0.11) {
            hang = along(hang, -0.05, 0.05);
            leaf(
                hang + (Math.round(down / 0.11) % 2 ? 0.06 : -0.06),
                h - down,
                0.04,
                random(0.07, 0.11) * (1 - down / long / 2),
            );
        }
        if (random() > 0.6)
            inked.blob(0.07, C.rose, hang, h - long * 0.4, 0.1, { facets: 1 });
    }
}

/** Stops walkers, but everyone sees over it. */
export function low({ w, look }: { w: number; look: 'rope' | 'hedge' }): Part {
    return {
        draw(world) {
            const { inked, random } = world;
            if (look === 'hedge') {
                const { pick } = createDraw(world, LOOK);
                inked.box(w, 0.8, 0.3, C.leaf, 0, 0, 0);
                for (let x = 0.2 - w / 2; x < w / 2 - 0.2; x += 0.2) {
                    const color = pick([
                        C.leaf,
                        C.leafDark,
                        C.leafDark,
                        C.pink,
                    ]);
                    inked.blob(
                        color === C.pink ? 0.07 : 0.13,
                        color,
                        x,
                        0.8,
                        random(-0.08, 0.08),
                        { scale: [1.2, 0.6, 1], facets: 0 },
                    );
                }
                return;
            }
            const gaps = Math.ceil(w / 1.3);
            const step = (w - 0.3) / gaps;
            for (let i = 0; i <= gaps; i++) {
                const x = i * step - (w - 0.3) / 2;
                inked.cyl(0.15, 0.15, 0.06, C.wood, x, 0, 0);
                inked.cyl(0.05, 0.05, 0.8, C.wood, x, 0, 0);
                if (i < gaps)
                    inked.tube(
                        [
                            [x, 0.7, 0],
                            [x + step / 2, 0.55, 0],
                            [x + step, 0.7, 0],
                        ],
                        0.025,
                        C.sun,
                    );
            }
        },
        boxes: [[-w / 2, w / 2, -0.15, 0.15, 0.8]],
    };
}

/** Locked, with bars to look through. */
export function gate({ w }: { w: number }): Part {
    return {
        draw({ inked }) {
            for (const side of [-1, 1]) {
                const x = side * (w / 2 - 0.1);
                inked.box(0.2, 2.05, 0.2, C.pink, x, 0, 0);
                inked.box(0.26, 0.08, 0.26, C.cream, x, 2.05, 0);
            }
            for (const y of [0.2, 1.7])
                inked.box(w - 0.4, 0.06, 0.06, C.pink, 0, y, 0);
            for (let x = 0.4 - w / 2; x < w / 2 - 0.3; x += 0.25) {
                inked.box(0.04, 1.75, 0.04, C.pink, x, 0.15, 0);
                inked.add(new ConeGeometry(0.05, 0.16, 6), C.sun, {
                    pos: [x, 1.98, 0],
                });
            }
            inked.box(0.18, 0.16, 0.08, C.sun, 0, 0.9, 0.06);
            inked.add(new TorusGeometry(0.06, 0.016, 6, 12), C.steel, {
                pos: [0, 1.08, 0.06],
            });
        },
        boxes: [[-w / 2, w / 2, -0.1, 0.1, 2.2]],
    };
}

/** Scenery: climbs away from its front. */
export function stairs({ w, steps }: { w: number; steps: number }): Part {
    return {
        draw({ inked }) {
            for (let i = 0; i < steps; i++)
                inked.box(
                    w,
                    0.2 * (i + 1),
                    0.4,
                    C.pave,
                    0,
                    0,
                    -0.4 * (i + 0.5),
                );
        },
    };
}

export function pole({ r }: { r: number }): Part {
    return {
        draw({ inked }) {
            inked.cyl(r * 0.7, r, 7, C.pave, 0, 0, 0, { sides: 9 });
            inked.box(1.5, 0.1, 0.1, C.wood, 0, 6.5, 0);
        },
        circles: [[0, 0, r]],
    };
}

/** A name plate fixed to whatever is behind it. */
export function board({
    text,
    w,
    y,
}: {
    text: string;
    w: number;
    y: number;
}): Part {
    const colors = { background: C.blue, color: C.paper };
    return {
        draw({ inked, sign }) {
            inked.box(w, 0.36, 0.06, C.blue, 0, y, 0);
            sign(text, w - 0.06, 0.3, 0, y + 0.18, 0.05, colors);
        },
    };
}
