import { SphereGeometry } from 'three';
import { newId } from '../engine/batch';
import type { Circle, Use } from '../engine/walk';
import { C } from './draw';
import type { Part } from '.';

const WALL = 0.16;
const FLOOR = 0.15;

/** Where its middle is along the wall, and how high its lower edge is. */
type Hole = {
    x: number;
    w: number;
    y: number;
    h: number;
    kind: 'window' | 'door';
};

/** One wall of a room, seen from inside. The door is a hole too, but it leads somewhere else. */
export function side({
    w,
    h,
    holes = [],
}: {
    w: number;
    h: number;
    holes?: Hole[];
}): Part {
    return {
        draw({ inked, glow }) {
            const id = newId();
            const wall = (x0: number, x1: number, y0: number, y1: number) => {
                if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
                const x = (x0 + x1) / 2;
                inked.box(x1 - x0, y1 - y0, WALL, C.butter, x, y0, -WALL / 2, {
                    id,
                });
            };
            let from = -w / 2;
            for (const hole of holes.toSorted((a, b) => a.x - b.x)) {
                const [x0, x1] = [hole.x - hole.w / 2, hole.x + hole.w / 2];
                wall(from, x0, 0, h);
                wall(x0, x1, 0, hole.y);
                wall(x0, x1, hole.y + hole.h, h);
                from = x1;
            }
            wall(from, w / 2, 0, h);

            for (const { x, w, y, h, kind } of holes) {
                const z = -WALL / 2;
                for (const end of [-1, 1])
                    inked.box(
                        0.1,
                        h + 0.1,
                        0.24,
                        C.teal,
                        x + (end * w) / 2,
                        y,
                        z,
                    );
                inked.box(w + 0.1, 0.1, 0.24, C.teal, x, y + h, z);
                if (kind === 'door') {
                    inked.box(w - 0.1, h - FLOOR, 0.07, C.teal, x, FLOOR, z);
                    glow.box(w - 0.4, 1.1, 0.1, C.glassLit, x, 0.9, z);
                    inked.blob(0.055, C.sun, x - w / 2 + 0.16, 1.05, 0);
                    continue;
                }
                inked.box(w + 0.3, 0.08, 0.36, C.wood, x, y - 0.06, 0.02);
                inked.box(w, 0.05, 0.08, C.teal, x, y + h * 0.72, z);
                const panes = Math.round(w / 1.4);
                for (let i = 1; i < panes; i++) {
                    const at = x - w / 2 + (i * w) / panes;
                    inked.box(0.06, h, 0.08, C.teal, at, y, z);
                }
            }
        },
        boxes: [[-w / 2, w / 2, -WALL, 0, h]],
        uses: holes
            .filter(({ kind }) => kind === 'door')
            .map(({ x }) => ({
                kind: 'door',
                to: 'alley',
                x,
                z: 0.4,
                face: Math.PI,
            })),
    };
}

export function tiles({ w, d }: { w: number; d: number }): Part {
    return {
        draw({ inked }) {
            inked.box(w, FLOOR, d, C.pave, 0, 0, 0);
        },
        floors: [[-w / 2, w / 2, -d / 2, d / 2, FLOOR]],
    };
}

/** `h` is its underside. Beams hang 0.2 below that. */
export function ceiling({
    w,
    d,
    h,
}: {
    w: number;
    d: number;
    h: number;
}): Part {
    return {
        draw({ inked }) {
            inked.box(w + WALL * 2, 0.14, d + WALL * 2, C.cream, 0, h, 0);
            for (let x = 1 - w / 2; x < w / 2; x += 1.8)
                inked.box(0.18, 0.2, d, C.wood, x, h - 0.2, 0);
        },
    };
}

/** A lamp under a ceiling at `h`. */
export function pendant({ h }: { h: number }): Part {
    return {
        draw({ inked, glow }) {
            inked.cyl(0.012, 0.012, 0.7, C.ink, 0, h - 0.7, 0);
            inked.cyl(0.06, 0.26, 0.2, C.pink, 0, h - 0.88, 0);
            glow.add(new SphereGeometry(0.1, 10, 8), C.glassLit, {
                pos: [0, h - 0.88, 0],
            });
        },
    };
}

/** Guests stand in front of it, at +z. */
export function counter({ w }: { w: number }): Part {
    return {
        draw({ inked }) {
            inked.box(w, 1.02, 0.66, C.wood, 0, 0, 0);
            inked.box(w + 0.1, 0.08, 0.72, C.cream, 0, 1.02, 0);
        },
        boxes: [[-w / 2, w / 2, -0.36, 0.36, 1.1]],
    };
}

/** Everything to work with along the wall behind the counter. `brew` and `sink` say where those are. */
export function backbar({
    w,
    brew,
    sink,
}: {
    w: number;
    brew: number;
    sink: number;
}): Part {
    return {
        draw({ inked }) {
            inked.box(w, 0.9, 0.56, C.sage, 0, 0, 0.28);
            inked.box(w, 0.06, 0.6, C.cream, 0, 0.9, 0.3);
            inked.box(0.95, 0.54, 0.42, C.red, brew, 0.96, 0.3);
            inked.box(0.8, 0.02, 0.42, C.steel, sink, 0.955, 0.3);
            for (const y of [1.75, 2.2])
                inked.box(w / 2, 0.06, 0.28, C.wood, w * 0.2, y, 0.15);
        },
        boxes: [[-w / 2, w / 2, 0, 0.6, 1.1]],
    };
}

export function fridge(): Part {
    return {
        draw({ inked, glow }) {
            inked.box(0.8, 1.95, 0.64, C.red, 0, 0, 0.32);
            glow.box(0.64, 1.3, 0.04, C.glassLit, 0, 0.42, 0.64);
        },
        boxes: [[-0.4, 0.4, 0, 0.68, 1.95]],
    };
}

export function bookcase({ w }: { w: number }): Part {
    return {
        draw({ inked }) {
            inked.box(w, 1.9, 0.42, C.wood, 0, 0, 0.21);
        },
        boxes: [[-w / 2, w / 2, 0, 0.46, 1.9]],
    };
}

/** A round table with chairs, the first one on the +z side. */
export function cafeTable({
    seats,
    r = 0.45,
}: {
    seats: number;
    r?: number;
}): Part {
    const chairs = Array.from({ length: seats }, (_, i): Use => {
        const a = (i * 2 * Math.PI) / seats;
        return {
            kind: 'seat',
            height: 0.48,
            x: Math.sin(a) * (r + 0.32),
            z: Math.cos(a) * (r + 0.32),
            face: a + Math.PI,
        };
    });
    return {
        draw({ inked }) {
            inked.cyl(r, r, 0.06, C.wood, 0, 0.7, 0, { sides: 20 });
            inked.cyl(0.05, 0.05, 0.7, C.ink, 0, 0, 0);
            for (const { x, z, face } of chairs)
                inked.at(x, 0, z, face, () => {
                    inked.box(0.42, 0.48, 0.42, C.blush, 0, 0, 0);
                    inked.box(0.42, 0.48, 0.05, C.blush, 0, 0.48, -0.2);
                });
        },
        circles: [[0, 0, r], ...chairs.map(({ x, z }): Circle => [x, z, 0.22])],
        uses: chairs,
    };
}

/** Faces the counter behind it. */
export function barStool(): Part {
    return {
        draw({ inked }) {
            inked.cyl(0.19, 0.19, 0.68, C.pink, 0, 0, 0, { sides: 12 });
        },
        circles: [[0, 0, 0.2]],
        uses: [{ kind: 'seat', height: 0.68, x: 0, z: 0, face: Math.PI }],
    };
}

/** A spot kept free for working at. */
export function post({
    name,
    face,
}: {
    name: Extract<Use, { kind: 'stand' }>['name'];
    face: number;
}): Part {
    return {
        draw() {},
        uses: [{ kind: 'stand', name, x: 0, z: 0, face }],
    };
}
