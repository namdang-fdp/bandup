import {
    CircleGeometry,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { newId } from '../engine/batch';
import type { Circle, Use } from '../engine/walk';
import type { World } from '../engine/world';
import { C, createDraw } from './draw';
import { LOOK } from './houses';
import type { Part } from '.';

const WALL = 0.16;
const FLOOR = 0.15;
/** Wood panels along the walls, up to here. */
const PANEL = 0.95;
const TILE = 0.44;
/** How high counters, chairs and stools are. */
const TOP = 0.95;
const CHAIR = 0.44;
const STOOL = 0.68;

/** Heights in there count from the floor, like those of seats. */
const onFloor =
    (draw: Part['draw']): Part['draw'] =>
    (world) =>
        world.inked.at(0, FLOOR, 0, 0, () => draw(world));

/** A glass with a filter on top, dripping coffee. */
function phin({ inked }: World, x: number, y: number, z: number) {
    inked.cyl(0.065, 0.055, 0.15, C.wood, x, y, z, { sides: 10 });
    inked.cyl(0.095, 0.095, 0.02, C.steel, x, y + 0.15, z, { sides: 10 });
    inked.cyl(0.065, 0.065, 0.1, C.steel, x, y + 0.17, z, { sides: 10 });
}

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
        draw(world) {
            const { inked, glow } = world;
            const id = newId();
            const wall = (x0: number, x1: number, y0: number, y1: number) => {
                if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
                const x = (x0 + x1) / 2;
                inked.box(x1 - x0, y1 - y0, WALL, C.butter, x, y0, -WALL / 2, {
                    id,
                });
            };
            const panel = (x0: number, x1: number, top = PANEL) => {
                const x = (x0 + x1) / 2;
                inked.box(x1 - x0, top, 0.05, C.teal, x, 0, 0.02);
                if (top === PANEL)
                    inked.box(x1 - x0, 0.07, 0.1, C.cream, x, top, 0.03);
            };
            let from = -w / 2;
            for (const hole of holes.toSorted((a, b) => a.x - b.x)) {
                const [x0, x1] = [hole.x - hole.w / 2, hole.x + hole.w / 2];
                wall(from, x0, 0, h);
                panel(from, x0);
                if (hole.y) panel(x0, x1, hole.y);
                wall(x0, x1, 0, hole.y);
                wall(x0, x1, hole.y + hole.h, h);
                from = x1;
            }
            wall(from, w / 2, 0, h);
            panel(from, w / 2);
            if (!holes.length)
                createDraw(world, LOOK).strokes(
                    w,
                    0.3 - w / 2,
                    w / 2 - 0.3,
                    1.2,
                    2.8,
                    0.012,
                );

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
                    // A sill, or you would see out under the door.
                    inked.box(w, FLOOR + 0.02, 0.24, C.wood, x, 0, z);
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

/** Cement tiles. One number for all of them, or ink would run along every joint. */
export function tiles({ w, d }: { w: number; d: number }): Part {
    return {
        draw({ inked }) {
            const id = newId();
            const lay = (
                [sx, sz]: [number, number],
                color: string,
                [x, y, z]: [number, number, number],
                turn = 0,
            ) =>
                inked.add(new PlaneGeometry(sx, sz), color, {
                    pos: [x, y, z],
                    rot: [-Math.PI / 2, 0, turn],
                    id,
                });
            const [nx, nz] = [Math.round(w / TILE), Math.round(d / TILE)];
            const size: [number, number] = [w / nx, d / nz];
            for (let i = 0; i < nx; i++)
                for (let j = 0; j < nz; j++) {
                    const x = (i + 0.5) * size[0] - w / 2;
                    const z = (j + 0.5) * size[1] - d / 2;
                    const plain = (i + j) % 2;
                    lay(size, plain ? C.pave : C.cream, [x, FLOOR, z]);
                    if (!plain)
                        lay(
                            [0.2, 0.2],
                            C.sage,
                            [x, FLOOR + 0.003, z],
                            Math.PI / 4,
                        );
                }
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
            inked.cyl(0.012, 0.012, 0.5, C.ink, 0, h - 0.5, 0);
            inked.cyl(0.06, 0.26, 0.2, C.pink, 0, h - 0.68, 0);
            glow.add(new SphereGeometry(0.1, 10, 8), C.glassLit, {
                pos: [0, h - 0.68, 0],
            });
        },
    };
}

/** Guests stand in front of it, at +z. What stands on it keeps out of the way of faces. */
export function counter({ w }: { w: number }): Part {
    return {
        draw: onFloor((world) => {
            const { inked, ticks } = world;
            const { pick, plant } = createDraw(world, LOOK);
            const [left, right] = [-w / 2, w / 2];
            inked.box(w, TOP - 0.08, 0.66, C.wood, 0, 0, 0);
            inked.box(w + 0.1, 0.08, 0.72, C.cream, 0, TOP - 0.08, 0);
            for (let x = left + 0.3; x < right; x += 0.4)
                ticks.box(0.02, TOP - 0.12, 0.01, C.ink, x, 0.02, 0.335);

            // Ready to go: a tray, and a bell to call with
            inked.box(0.7, 0.03, 0.4, C.clay, left + 1.1, TOP, 0.05);
            phin(world, left + 0.95, TOP + 0.03, 0.05);
            phin(world, left + 1.25, TOP + 0.03, 0.08);
            inked.cyl(0.02, 0.08, 0.07, C.sun, left + 1.75, TOP, 0.15);
            for (let i = 0; i < 4; i++)
                phin(world, left + 2.3 + i * 0.27, TOP, 0.05);

            // Cakes behind glass
            const cakes = right - 2.9;
            inked.box(1.3, 0.28, 0.46, C.paper, cakes, TOP, 0.02);
            inked.box(1.2, 0.2, 0.03, C.glass, cakes, TOP + 0.04, 0.25);
            // Two sliding doors for whoever serves
            for (const x of [cakes - 0.31, cakes + 0.31])
                inked.box(0.58, 0.2, 0.02, C.glass, x, TOP + 0.04, -0.215);
            for (let i = 0; i < 5; i++) {
                const cake = pick([C.clay, C.sun, C.blush]);
                const x = cakes - 0.44 + i * 0.22;
                inked.blob(0.075, cake, x, TOP + 0.11, 0.27, { facets: 1 });
            }

            // The till, a little to the side of whoever takes orders
            const till = right - 1.6;
            inked.box(0.42, 0.14, 0.34, C.ink, till, TOP, 0);
            inked.box(0.36, 0.22, 0.04, C.sky, till, TOP + 0.16, 0.05, {
                rot: [0.3, 0, 0],
            });
            plant(right - 0.25, TOP, 0.1, 0.6, C.pink);
        }),
        boxes: [[-w / 2, w / 2, -0.36, 0.36, FLOOR + TOP]],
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
        draw: onFloor((world) => {
            const { inked, ticks, random, sign } = world;
            const { pick } = createDraw(world, LOOK);
            inked.box(w, TOP - 0.06, 0.56, C.sage, 0, 0, 0.28);
            inked.box(w, 0.06, 0.6, C.cream, 0, TOP - 0.06, 0.3);
            for (let x = 0.7 - w / 2; x < w / 2; x += 0.7)
                ticks.box(0.02, TOP - 0.14, 0.01, C.ink, x, 0.05, 0.565);

            inked.box(0.95, 0.12, 0.42, C.ink, brew, TOP, 0.3);
            inked.box(0.95, 0.14, 0.3, C.steel, brew, TOP + 0.12, 0.2);
            inked.box(0.95, 0.3, 0.36, C.red, brew, TOP + 0.24, 0.26);
            for (const x of [brew - 0.22, brew + 0.22]) {
                inked.cyl(0.05, 0.05, 0.07, C.steel, x, TOP + 0.18, 0.42, {
                    sides: 8,
                });
                inked.box(0.05, 0.04, 0.16, C.ink, x, TOP + 0.17, 0.5);
            }
            for (let x = brew - 0.3; x < brew + 0.4; x += 0.2)
                inked.cyl(0.05, 0.04, 0.09, C.paper, x, TOP + 0.54, 0.26, {
                    sides: 9,
                });
            const grinder = brew - 0.75;
            inked.box(0.22, 0.34, 0.26, C.ink, grinder, TOP, 0.28);
            inked.cyl(0.13, 0.07, 0.22, C.glass, grinder, TOP + 0.34, 0.28, {
                sides: 10,
            });

            inked.box(0.8, 0.02, 0.42, C.steel, sink, TOP, 0.3);
            ticks.box(0.66, 0.01, 0.3, C.glass, sink, TOP + 0.02, 0.3);
            inked.tube(
                [
                    [sink, TOP, 0.1],
                    [sink, TOP + 0.34, 0.1],
                    [sink, TOP + 0.38, 0.22],
                    [sink, TOP + 0.28, 0.28],
                ],
                0.025,
                C.steel,
            );

            const shelves = [w * 0.2 - w / 4, w * 0.2 + w / 4];
            for (const y of [1.65, 2.1]) {
                inked.box(w / 2, 0.06, 0.28, C.wood, w * 0.2, y, 0.15);
                for (let x = shelves[0] + 0.15; x < shelves[1]; x += 0.26) {
                    const color = pick([
                        C.teal,
                        C.pink,
                        C.sun,
                        C.clay,
                        C.cream,
                        C.sage,
                    ]);
                    // Jars and cups
                    if (random() > 0.4)
                        inked.cyl(0.08, 0.08, 0.22, color, x, y + 0.06, 0.16, {
                            sides: 9,
                        });
                    else
                        inked.cyl(0.07, 0.05, 0.11, color, x, y + 0.06, 0.16, {
                            sides: 9,
                        });
                }
            }

            const menu = -w * 0.29;
            inked.box(2.1, 1.3, 0.06, C.wood, menu, 1.58, 0.04);
            [
                ['cà phê sữa đá 25k', C.sun],
                ['bạc xỉu 28k', C.cream],
                ['trà đá 5k', C.cream],
                ['small talk 0đ', C.blush],
            ].forEach(([text, color], i) =>
                sign(text, 1.96, 0.29, menu, 2.68 - i * 0.3, 0.08, {
                    background: C.ink,
                    color,
                }),
            );
        }),
        boxes: [[-w / 2, w / 2, 0, 0.6, FLOOR + TOP]],
    };
}

export function fridge(): Part {
    return {
        draw: onFloor(({ inked, glow, random }) => {
            inked.box(0.8, 1.95, 0.6, C.red, 0, 0, 0.3);
            glow.box(0.64, 1.3, 0.04, C.glassLit, 0, 0.42, 0.6);
            const drinks = [C.teal, C.pink, C.clay];
            for (let row = 0; row < 3; row++)
                for (let i = 0; i < 5; i++) {
                    const color = drinks[Math.floor(random(0, 3))];
                    const [x, y] = [i * 0.12 - 0.24, 0.5 + row * 0.42];
                    inked.cyl(0.04, 0.045, 0.2, color, x, y, 0.63, {
                        sides: 7,
                    });
                }
        }),
        boxes: [[-0.4, 0.4, 0, 0.68, FLOOR + 1.95]],
    };
}

export function bookcase({ w }: { w: number }): Part {
    return {
        draw: onFloor((world) => {
            const { inked, random } = world;
            const { pick, plant } = createDraw(world, LOOK);
            inked.box(w, 1.9, 0.36, C.wood, 0, 0, 0.18);
            for (let y = 0.1; y < 1.8; y += 0.45) {
                inked.box(w - 0.14, 0.38, 0.03, C.glass, 0, y, 0.36);
                for (let x = 0.14 - w / 2; x < w / 2 - 0.12; x += 0.115) {
                    const color = pick([
                        C.teal,
                        C.sun,
                        C.red,
                        C.blue,
                        C.sage,
                        C.cream,
                        C.pink,
                    ]);
                    if (random() > 0.14)
                        inked.box(
                            0.09,
                            random(0.24, 0.35),
                            0.1,
                            color,
                            x,
                            y,
                            0.4,
                        );
                }
            }
            // An old radio, and something green
            inked.box(0.5, 0.28, 0.2, C.red, -w / 4, 1.9, 0.18);
            inked.cyl(0.08, 0.08, 0.02, C.cream, 0.12 - w / 4, 2.04, 0.29, {
                rot: [Math.PI / 2, 0, 0],
            });
            plant(w * 0.3, 1.9, 0.2, 1.1, C.pink);
        }),
        boxes: [[-w / 2, w / 2, 0, 0.46, FLOOR + 1.9]],
        uses: [{ kind: 'sound', name: 'radio', x: -w / 4, z: 0.18, face: 0 }],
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
            height: CHAIR,
            x: Math.sin(a) * (r + 0.32),
            z: Math.cos(a) * (r + 0.32),
            face: a + Math.PI,
        };
    });
    return {
        draw: onFloor((world) => {
            const { inked } = world;
            const { pick } = createDraw(world, LOOK);
            inked.cyl(r, r, 0.06, C.wood, 0, 0.62, 0, { sides: 20 });
            inked.cyl(0.05, 0.05, 0.62, C.ink, 0, 0, 0);
            inked.cyl(0.24, 0.28, 0.04, C.ink, 0, 0, 0);
            phin(world, -0.16, 0.68, 0.12);
            phin(world, 0.17, 0.68, -0.1);
            // One flower in a vase
            inked.cyl(0.04, 0.05, 0.13, C.teal, 0, 0.68, 0);
            inked.blob(0.07, pick([C.pink, C.sun]), 0, 0.88, 0, { facets: 1 });
            for (const { x, z, face } of chairs)
                inked.at(x, 0, z, face, () => {
                    const color = pick([C.pink, C.teal, C.sun, C.blush]);
                    const id = newId();
                    inked.box(0.44, 0.06, 0.42, color, 0, CHAIR - 0.06, 0);
                    for (const dx of [-0.18, 0.18]) {
                        inked.box(
                            0.05,
                            CHAIR - 0.06,
                            0.05,
                            C.wood,
                            dx,
                            0,
                            0.17,
                            {
                                id,
                            },
                        );
                        inked.box(0.05, 0.9, 0.05, C.wood, dx, 0, -0.19, {
                            id,
                        });
                    }
                    inked.box(0.42, 0.2, 0.05, color, 0, 0.68, -0.19);
                });
        }),
        circles: [[0, 0, r], ...chairs.map(({ x, z }): Circle => [x, z, 0.22])],
        uses: chairs,
    };
}

/** Faces the counter behind it. */
export function barStool(): Part {
    return {
        draw: onFloor(({ inked }) => {
            const id = newId();
            inked.cyl(0.19, 0.19, 0.06, C.pink, 0, STOOL - 0.06, 0, {
                sides: 12,
            });
            for (const x of [-0.12, 0.12])
                for (const z of [-0.12, 0.12])
                    inked.box(0.04, STOOL - 0.06, 0.04, C.wood, x, 0, z, {
                        id,
                    });
            inked.add(new TorusGeometry(0.16, 0.015, 5, 14), C.steel, {
                pos: [0, 0.22, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        }),
        circles: [[0, 0, 0.2]],
        uses: [{ kind: 'seat', height: STOOL, x: 0, z: 0, face: Math.PI }],
    };
}

/** Hills under a sun, in a frame. Its middle is at the height of your eyes. */
export function picture({ w, h }: { w: number; h: number }): Part {
    return {
        draw(world) {
            const { inked, ticks, random } = world;
            const { pick } = createDraw(world, LOOK);
            const y = 1.75;
            inked.box(w, h, 0.05, C.wood, 0, y - h / 2, 0.03);
            const sky = pick([C.sky, C.butter, C.blush]);
            ticks.box(w - 0.12, h - 0.12, 0.01, sky, 0, y - h / 2 + 0.06, 0.07);
            ticks.add(new CircleGeometry(h * 0.12, 16), C.paper, {
                pos: [random(-0.2, 0.2) * w, y + h * 0.2, 0.082],
            });
            const low = y - h / 2 + 0.06;
            [C.sage, C.leaf, C.leafDark].forEach((color, i) => {
                const tall = h * (0.42 - i * 0.1);
                ticks.box(
                    w - 0.12,
                    tall,
                    0.004,
                    color,
                    0,
                    low,
                    0.09 + i * 0.008,
                );
            });
        },
    };
}

/** Something soft underfoot. */
export function rug({ r }: { r: number }): Part {
    return {
        draw: onFloor(({ inked }) => {
            [C.pink, C.butter, C.blush].forEach((color, i) =>
                inked.cyl(
                    r * (1 - i * 0.22),
                    r * (1 - i * 0.22),
                    0.01 + i * 0.004,
                    color,
                    0,
                    0,
                    0,
                    { sides: 32 },
                ),
            );
        }),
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
