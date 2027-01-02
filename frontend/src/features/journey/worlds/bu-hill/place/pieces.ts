/** What only this hill has: slopes, houses you can look into, and what stands in them. */
import { ConeGeometry, ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import type { Box, Circle } from '@/features/town/engine/walk';
import type { World } from '@/features/town/engine/world';
import { kit, type Part, type Placed } from '@/features/town/kit';
import { C, createDraw } from '@/features/town/kit/draw';
import { LOOK } from '@/features/town/kit/houses';
import { own } from '../../../street/data/parts';
import { DOOR, RISE, ROOM, type Terrace } from './spots';

export const STONE = '#d8c3cf';
export const ROAD = '#cbb7c9';
const TILE = ['#d9704f', '#c8603f'] as const;

/** The same piece, standing `h` metres higher. */
export function raise(
    h: number,
    { piece, at, turn, seed, options }: Placed,
): Placed {
    const part = (kit[piece] as (options: unknown) => Part)(options);
    return {
        ...own(at, lift(h, part), seed),
        turn,
    };
}
const lift = (h: number, part: Part): Part => ({
    draw: (world) => world.inked.at(0, h, 0, 0, () => part.draw(world)),
    boxes: part.boxes?.map(([x0, x1, z0, z1, top, bottom]): Box => [
        x0,
        x1,
        z0,
        z1,
        top + h,
        bottom && bottom + h,
    ]),
    circles: part.circles,
    floors: part.floors?.map(([x0, x1, z0, z1, top]): Box => [
        x0,
        x1,
        z0,
        z1,
        top + h,
    ]),
});

/** A road that goes up to the right. You stand on strips too thin to see. */
export function slope({ x0, x1, z0, z1, h }: Terrace): Placed {
    const [w, d] = [x1 - x0, z1 - z0];
    const strips = 24;
    return own([x0, (z0 + z1) / 2], {
        draw({ inked, ticks }) {
            const side = new Shape();
            side.moveTo(0, -0.25);
            side.lineTo(w, -0.25);
            side.lineTo(w, h + RISE);
            side.lineTo(0, h);
            inked.add(
                new ExtrudeGeometry(side, {
                    depth: d,
                    bevelEnabled: false,
                }),
                ROAD,
                { pos: [0, 0, -d / 2] },
            );
            const tilt = Math.atan2(RISE, w);
            for (let i = 1; i < 9; i++)
                for (const [z, long] of [
                    [-d / 4, 0.42],
                    [d / 4, 0.4],
                ])
                    ticks.box(
                        0.03,
                        0.006,
                        d * long,
                        '#a48fa8',
                        (i / 9) * w,
                        h + (i / 9) * RISE + 0.008,
                        z + (i % 2) * 0.1,
                        { rot: [0, 0, tilt] },
                    );
        },
        floors: Array.from({ length: strips }, (_, i): Box => [
            (i / strips) * w,
            ((i + 1) / strips) * w,
            -d / 2,
            d / 2,
            h + ((i + 1) / strips) * RISE,
        ]),
    });
}

/** A low wall with a cap. `h` is where it stands. */
export const parapet = (
    x0: number,
    x1: number,
    z: number,
    h: number,
    h1 = h,
    high = 0.5,
): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            const tilt = Math.atan2(h1 - h, w);
            const long = Math.hypot(w, h1 - h);
            const y = (h + h1) / 2;
            inked.box(long, high, 0.2, STONE, 0, y, 0, { rot: [0, 0, tilt] });
            inked.box(long + 0.06, 0.09, 0.3, C.cream, 0, y + high, 0, {
                rot: [0, 0, tilt],
            });
        },
        boxes: [
            [(x0 - x1) / 2, (x1 - x0) / 2, -0.1, 0.1, Math.max(h, h1) + high],
        ],
    });
/** The same, from north to south. */
export const parapetZ = (
    x: number,
    z0: number,
    z1: number,
    h: number,
    high = 0.5,
): Placed =>
    own([x, (z0 + z1) / 2], {
        draw({ inked }) {
            const d = z1 - z0;
            inked.box(0.2, high, d, STONE, 0, h, 0);
            inked.box(0.3, 0.09, d + 0.06, C.cream, 0, h + high, 0);
        },
        boxes: [[-0.1, 0.1, (z0 - z1) / 2, (z1 - z0) / 2, h + high]],
    });

/** Grass and bushes where nobody walks: `top` is how high. */
export const bank = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    seed = 1,
    bushy = 5,
): Placed =>
    own(
        [(x0 + x1) / 2, (z0 + z1) / 2],
        {
            draw({ inked, random }) {
                const [w, d] = [x1 - x0, z1 - z0];
                inked.box(w, top + 0.3, d, '#8dbb84', 0, -0.3, 0);
                for (let i = 0; i < bushy; i++)
                    inked.blob(
                        random(0.35, 0.8),
                        random() > 0.5 ? C.leaf : C.leafDark,
                        random(-0.45, 0.45) * w,
                        top + 0.15,
                        random(-0.4, 0.4) * d,
                        { facets: 2, scale: [1.2, 0.8, 1] },
                    );
            },
        },
        seed,
    );

export type HouseLook = {
    wall: string;
    trim: string;
    inside: string;
    flower: string;
    number: string;
    /** The middle of the window in the back wall, counted from the left. */
    window: number;
};

/** What never sinks: a floor, a back wall with a window, and two side walls. */
export const shell = (at: Placed['at'], h: number, look: HouseLook): Placed =>
    own(
        at,
        lift(h, {
            draw(world) {
                const { inked, ticks } = world;
                const { w, d, wall } = ROOM;
                const { windowAt } = createDraw(world, LOOK);
                inked.box(w, 0.02, d, '#d9a877', w / 2, 0, -d / 2);
                for (let z = -d + 0.5; z < 0; z += 0.5)
                    ticks.box(w - 0.2, 0.004, 0.02, '#a8744f', w / 2, 0.024, z);
                inked.box(w + 0.2, wall, 0.2, look.inside, w / 2, 0, -d - 0.1);
                for (const x of [-0.1, w + 0.1])
                    inked.box(0.2, wall, d + 0.2, look.wall, x, 0, -d / 2);
                // A lighter skin on the side you see from above
                inked.box(
                    0.02,
                    wall - 0.02,
                    d - 0.02,
                    look.inside,
                    0.012,
                    0,
                    -d / 2,
                );
                inked.box(
                    0.02,
                    wall - 0.02,
                    d - 0.02,
                    look.inside,
                    w - 0.012,
                    0,
                    -d / 2,
                );
                inked.box(w, 0.12, 0.04, look.trim, w / 2, 0, -d + 0.02);
                windowAt(look.window, 1.15, -d + 0.02, 1.3, 1, undefined, true);
                // Curtains
                for (const side of [-1, 1])
                    inked.box(
                        0.24,
                        1.25,
                        0.08,
                        look.flower,
                        look.window + side * 0.74,
                        1.02,
                        -d + 0.12,
                    );
            },
            floors: [[0, ROOM.w, -ROOM.d, 0.3, 0]],
            boxes: [
                [-0.2, 0, -ROOM.d, 0, ROOM.wall],
                [ROOM.w, ROOM.w + 0.2, -ROOM.d, 0, ROOM.wall],
                [-0.2, ROOM.w + 0.2, -ROOM.d - 0.2, -ROOM.d, ROOM.wall],
            ],
        }),
    );

/** The front and the roof, in one group of their own: they sink while you are inside. */
export const facade = (at: Placed['at'], h: number, look: HouseLook): Placed =>
    own(
        at,
        lift(h, {
            draw(world) {
                const { inked, sign, ticks } = world;
                const { windowAt, plant } = createDraw(world, LOOK);
                const { w, d, wall } = ROOM;
                inked.box(
                    DOOR.x0 + 0.2,
                    wall,
                    0.2,
                    look.wall,
                    (DOOR.x0 - 0.2) / 2,
                    0,
                    0,
                );
                inked.box(
                    w + 0.2 - DOOR.x1,
                    wall,
                    0.2,
                    look.wall,
                    (DOOR.x1 + w + 0.2) / 2,
                    0,
                    0,
                );
                inked.box(
                    DOOR.x1 - DOOR.x0,
                    wall - 2.05,
                    0.2,
                    look.wall,
                    (DOOR.x0 + DOOR.x1) / 2,
                    2.05,
                    0,
                );
                // The door stands open: a dark way in with a frame
                for (const x of [DOOR.x0 - 0.05, DOOR.x1 + 0.05])
                    inked.box(0.12, 2.1, 0.28, C.cream, x, 0, 0);
                inked.box(
                    DOOR.x1 - DOOR.x0 + 0.24,
                    0.12,
                    0.28,
                    C.cream,
                    (DOOR.x0 + DOOR.x1) / 2,
                    2.05,
                    0,
                );
                inked.box(
                    w + 0.4,
                    0.22,
                    0.26,
                    look.trim,
                    w / 2,
                    0,
                    0.01 + 0.02,
                );
                inked.box(
                    DOOR.x1 - DOOR.x0,
                    0.24,
                    0.3,
                    '#d9a877',
                    (DOOR.x0 + DOOR.x1) / 2,
                    -0.005,
                    0.01,
                );
                windowAt(4.6, 0.95, 0.1, 1.3, 1, look.trim);
                inked.box(1.7, 0.2, 0.26, C.wood, 4.6, 0.62, 0.24);
                for (const x of [4.05, 4.6, 5.15])
                    // Low ones where Muc looks out
                    plant(
                        x,
                        0.66,
                        0.26,
                        look.number === '1' ? 0.4 : 0.7,
                        look.flower,
                    );
                for (let i = 0; i < 6; i++) {
                    const x = 4.6 + (i - 2.5) * 0.34;
                    const color = i % 2 ? C.cream : look.trim;
                    inked.box(0.34, 0.05, 0.75, color, x, 2.3, 0.44, {
                        rot: [0.42, 0, 0],
                    });
                    inked.box(0.34, 0.16, 0.04, color, x, 2.02, 0.79);
                }
                inked.box(0.62, 0.62, 0.06, look.trim, 2.95, 1.35, 0.12);
                sign(look.number, 0.5, 0.5, 2.95, 1.66, 0.155, {
                    background: C.cream,
                });
                // New tiles, row over row
                const rows = 7;
                for (const back of [0, 1])
                    for (let i = 0; i < rows; i++) {
                        const long = (d / 2 + 0.55) / rows;
                        const z = back
                            ? -d - 0.45 + (i + 0.5) * long
                            : 0.45 - (i + 0.5) * long;
                        inked.box(
                            w + 0.7,
                            0.12,
                            long + 0.1,
                            TILE[i % 2],
                            w / 2,
                            wall + 0.05 + i * 0.2,
                            z,
                            {
                                rot: [(back ? -1 : 1) * 0.5, 0, 0],
                            },
                        );
                    }
                inked.box(
                    w + 0.8,
                    0.16,
                    0.24,
                    C.cream,
                    w / 2,
                    wall + rows * 0.2 + 0.05,
                    -d / 2,
                );
                for (const x of [-0.1, w + 0.1]) {
                    const side = new Shape();
                    side.moveTo(0, 0);
                    side.lineTo(-d, 0);
                    side.lineTo(-d / 2, rows * 0.2);
                    inked.add(
                        new ExtrudeGeometry(side, {
                            depth: 0.18,
                            bevelEnabled: false,
                        }),
                        look.wall,
                        {
                            pos: [x + 0.09, wall, 0],
                            rot: [0, -Math.PI / 2, 0],
                        },
                    );
                }
                for (let i = 0; i < 7; i++)
                    ticks.box(
                        0.2,
                        0.02,
                        0.01,
                        C.ink,
                        3.4 + ((i * 1.37) % 3.2),
                        0.4 + ((i * 0.53) % 1.9),
                        0.11,
                    );
            },
            boxes: [
                [-0.2, DOOR.x0, -0.1, 0.1, ROOM.wall],
                [DOOR.x1, ROOM.w + 0.2, -0.1, 0.1, ROOM.wall],
                // Overhead, so that you look under the roof too
                [-0.3, ROOM.w + 0.3, -ROOM.d, 0.4, ROOM.wall + 1.5, ROOM.wall],
            ],
        }),
    );

/* Furniture. Its back is to the north, and `at` is the middle of its foot. */
type Draw = (world: World) => void;
export const thing = (
    at: Placed['at'],
    h: number,
    draw: Draw,
    boxes: Box[] = [],
    circles: Circle[] = [],
): Placed => own(at, lift(h, { draw, boxes, circles }));

export const bed = (at: Placed['at'], h: number, color: string): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(2.1, 0.3, 1.1, C.wood, 0, 0, 0);
            inked.box(2, 0.18, 1, C.paper, 0, 0.3, 0);
            inked.box(1.35, 0.1, 1.06, color, 0.32, 0.42, 0);
            inked.box(0.44, 0.14, 0.7, C.cream, -0.72, 0.46, 0);
            inked.box(0.1, 0.85, 1.14, C.wood, -1.05, 0, 0);
        },
        [[-1.1, 1.05, -0.56, 0.56, 0.5]],
    );
/** The same bed, head to the north. */
export const bedZ = (at: Placed['at'], h: number, color: string): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(1.1, 0.3, 2, C.wood, 0, 0, 0);
            inked.box(1, 0.18, 1.9, C.paper, 0, 0.3, 0);
            inked.box(1.06, 0.1, 1.3, color, 0, 0.42, 0.28);
            inked.box(0.7, 0.14, 0.4, C.cream, 0, 0.46, -0.68);
            inked.box(1.14, 0.85, 0.1, C.wood, 0, 0, -1);
        },
        [[-0.56, 0.56, -1.05, 1, 0.5]],
    );

export const desk = (
    at: Placed['at'],
    h: number,
    w: number,
    d: number,
    top = 0.72,
    color: string = C.wood,
): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(w, 0.07, d, color, 0, top - 0.07, 0);
            for (const x of [-1, 1])
                for (const z of [-1, 1])
                    inked.box(
                        0.07,
                        top - 0.07,
                        0.07,
                        color,
                        x * (w / 2 - 0.08),
                        0,
                        z * (d / 2 - 0.08),
                    );
        },
        [[-w / 2, w / 2, -d / 2, d / 2, top]],
    );

export const wardrobe = (at: Placed['at'], h: number): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(1, 1.75, 0.6, '#a9714f', 0, 0, 0);
            inked.box(1.08, 0.08, 0.68, C.wood, 0, 1.75, 0);
            for (const x of [-0.24, 0.24]) {
                inked.box(0.44, 1.5, 0.04, '#bb8560', x, 0.14, 0.31);
                inked.blob(0.035, C.sun, x * 0.25, 0.85, 0.35, { facets: 1 });
            }
        },
        [[-0.5, 0.5, -0.3, 0.3, 1.8]],
    );

/** A long board on brackets, with jars at one end. Nothing below it. */
export const wallShelf = (
    at: Placed['at'],
    h: number,
    w: number,
    y: number,
    jars = 0,
): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(w, 0.07, 0.42, C.wood, 0, y, 0);
            for (const x of [-0.4, 0.4])
                inked.box(0.06, 0.22, 0.34, C.wood, x * w, y - 0.22, -0.02);
            for (let i = 0; i < jars; i++)
                inked.cyl(
                    0.07,
                    0.07,
                    0.18,
                    [C.red, C.sun, C.leaf][i % 3],
                    w / 2 - 0.14 - i * 0.18,
                    y + 0.07,
                    0,
                );
        },
        [[-w / 2, w / 2, -0.2, 0.2, y]],
    );
export const wallShelfZ = (
    at: Placed['at'],
    h: number,
    d: number,
    y: number,
): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(0.42, 0.07, d, C.wood, 0, y, 0);
            for (const z of [-0.4, 0.4])
                inked.box(0.34, 0.22, 0.06, C.wood, -0.02, y - 0.22, z * d);
        },
        [[-0.2, 0.2, -d / 2, d / 2, y]],
    );

export const stove = (at: Placed['at'], h: number): Placed =>
    thing(
        at,
        h,
        ({ inked, glow }) => {
            inked.box(1.3, 0.72, 0.62, C.cream, 0, 0, 0);
            inked.box(1.36, 0.07, 0.68, C.steel, 0, 0.72, 0);
            inked.box(0.5, 0.36, 0.04, C.ink, -0.28, 0.16, 0.31);
            glow.box(0.4, 0.16, 0.04, '#ffb46a', -0.28, 0.2, 0.32);
            for (const x of [0.15, 0.32, 0.49])
                inked.cyl(0.045, 0.045, 0.05, C.red, x, 0.5, 0.32, {
                    rot: [Math.PI / 2, 0, 0],
                });
            inked.cyl(0.2, 0.2, 0.03, C.ink, -0.3, 0.79, 0);
        },
        [[-0.66, 0.66, -0.32, 0.32, 0.8]],
    );

export const books = (at: Placed['at'], h: number, y: number): Placed =>
    thing(at, h, ({ inked }) => {
        [C.pink, C.teal, C.sun, C.blue].forEach((color, i) =>
            inked.box(
                0.36 - i * 0.02,
                0.09,
                0.46 - i * 0.03,
                color,
                0,
                y + i * 0.095,
                0,
                { rot: [0, i * 0.12 - 0.15, 0] },
            ),
        );
    });

/** The door of the last house, seen open from inside: you can look at what hangs behind it. */
export const doorLeaf = (at: Placed['at'], h: number, color: string): Placed =>
    thing(
        at,
        h,
        ({ inked }) => {
            inked.box(0.08, 2, 1.2, color, 0, 0.02, -0.6);
            inked.box(0.1, 0.08, 0.3, C.wood, 0.06, 1.55, -0.6);
            inked.cyl(0.025, 0.025, 0.14, C.sun, 0.13, 1.5, -0.6, {
                rot: [0, 0, -1.2],
            });
            inked.blob(0.05, C.sun, -0.07, 0.95, -1.05, { facets: 1 });
        },
        [[-0.05, 0.05, -1.2, 0, 2]],
    );
export const hook = (at: Placed['at'], h: number, y: number): Placed =>
    thing(at, h, ({ inked }) => {
        inked.box(0.34, 0.1, 0.06, C.wood, 0, y, 0.03);
        inked.cyl(0.025, 0.025, 0.14, C.sun, 0, y - 0.04, 0.1, {
            rot: [1.2, 0, 0],
        });
    });
/** Where a picture or a guitar could hang: a nail on a light patch. */
export const nail = (
    at: Placed['at'],
    h: number,
    y: number,
    side = false,
): Placed =>
    thing(at, h, ({ inked }) => {
        if (side) inked.box(0.03, 0.9, 0.5, C.cream, 0.02, y - 0.5, 0);
        else inked.box(0.5, 0.9, 0.03, C.cream, 0, y - 0.5, 0.02);
        inked.blob(0.035, C.ink, side ? 0.06 : 0, y + 0.28, side ? 0 : 0.06, {
            facets: 1,
        });
    });
export const rug = (
    at: Placed['at'],
    h: number,
    r: number,
    color: string,
): Placed =>
    thing(at, h, ({ inked }) => {
        inked.cyl(r, r, 0.025, color, 0, 0.02, 0, { sides: 28 });
        inked.cyl(r * 0.7, r * 0.7, 0.01, C.cream, 0, 0.045, 0, { sides: 28 });
    });

export const pots = (
    x: number,
    z: number,
    h: number,
    flower: string,
    seed = 1,
): Placed =>
    own(
        [x, z],
        lift(h, {
            draw(world) {
                const { plant } = createDraw(world, LOOK);
                plant(0, 0, 0, 1.25, flower);
                plant(0.45, 0, 0.05, 0.9, flower);
            },
            circles: [[0.2, 0, 0.36]],
        }),
        seed,
    );

export const TRUCK = { long: 5.6, wide: 2.1 };
/** Mr. Binh's truck, its nose to the east. Loaded or not. */
export const truck = (at: Placed['at'], load = 7): Placed =>
    own(
        at,
        {
            draw(world) {
                const { inked, glow, sign, random } = world;
                const { long, wide } = TRUCK;
                const [x0, x1] = [-long / 2, long / 2];
                for (const x of [x0 + 1, x0 + 1.75, x1 - 0.95])
                    for (const side of [-1, 1]) {
                        inked.cyl(
                            0.42,
                            0.42,
                            0.28,
                            C.ink,
                            x,
                            0.28,
                            (side * wide) / 2 - side * 0.1,
                            {
                                rot: [Math.PI / 2, 0, 0],
                                sides: 20,
                            },
                        );
                        inked.cyl(
                            0.2,
                            0.2,
                            0.3,
                            C.steel,
                            x,
                            0.27,
                            (side * wide) / 2 - side * 0.1,
                            {
                                rot: [Math.PI / 2, 0, 0],
                            },
                        );
                    }
                inked.box(long, 0.18, wide - 0.3, '#5a4a68', 0, 0.55, 0);
                // The bed with low sides, and an orange cab
                const bedLong = 3.7;
                inked.box(
                    bedLong,
                    0.1,
                    wide,
                    C.wood,
                    x0 + bedLong / 2,
                    0.73,
                    0,
                );
                for (const side of [-1, 1])
                    inked.box(
                        bedLong,
                        0.46,
                        0.08,
                        C.teal,
                        x0 + bedLong / 2,
                        0.83,
                        side * (wide / 2 - 0.04),
                    );
                inked.box(0.08, 0.9, wide, C.teal, x0 + bedLong, 0.83, 0);
                const cab = newId();
                inked.box(1.7, 0.85, wide, '#f08a3c', x1 - 0.85, 0.62, 0, {
                    id: cab,
                });
                inked.box(
                    1.25,
                    0.85,
                    wide - 0.14,
                    '#f08a3c',
                    x1 - 1.05,
                    1.47,
                    0,
                    { id: cab },
                );
                inked.box(1.35, 0.1, wide, C.cream, x1 - 1.05, 2.3, 0);
                for (const side of [-1, 1]) {
                    inked.box(
                        0.72,
                        0.52,
                        0.04,
                        C.sky,
                        x1 - 1,
                        1.62,
                        side * (wide / 2 - 0.06),
                    );
                    inked.box(
                        0.16,
                        0.05,
                        0.05,
                        C.ink,
                        x1 - 1.3,
                        1.2,
                        side * (wide / 2 + 0.01),
                    );
                }
                inked.box(0.05, 0.56, wide - 0.4, C.sky, x1 - 0.41, 1.6, 0);
                for (const side of [-1, 1])
                    glow.cyl(
                        0.14,
                        0.14,
                        0.06,
                        C.glassLit,
                        x1 + 0.01,
                        0.95,
                        side * 0.7,
                        { rot: [0, 0, Math.PI / 2] },
                    );
                inked.box(0.1, 0.16, wide - 0.6, C.steel, x1 + 0.02, 0.62, 0);
                sign(
                    'CHUYỂN NHÀ',
                    2.3,
                    0.34,
                    x0 + bedLong / 2,
                    1.06,
                    wide / 2 + 0.012,
                    { background: C.teal, color: C.cream },
                );
                for (let i = 0; i < load; i++) {
                    const w = random(0.5, 0.75);
                    inked.box(
                        w,
                        random(0.4, 0.62),
                        0.62,
                        i % 2 ? '#d9a066' : '#c98d55',
                        x0 + 0.5 + (i % 4) * 0.84,
                        0.83 + Math.floor(i / 4) * 0.5,
                        i % 2 ? 0.4 : -0.42,
                        {
                            rot: [0, random(-0.1, 0.1), 0],
                        },
                    );
                }
            },
            boxes: [
                [
                    -TRUCK.long / 2,
                    TRUCK.long / 2,
                    -TRUCK.wide / 2,
                    TRUCK.wide / 2,
                    2.3,
                ],
            ],
        },
        4,
    );

/** A mango tree with yellow fruit. */
export const mango = (x: number, z: number, h: number): Placed =>
    own(
        [x, z],
        lift(h, {
            draw(world) {
                const { tree } = createDraw(world, LOOK);
                tree(0, 0, 0, 1.05);
                for (const [dx, dy, dz] of [
                    [-0.7, 2.9, 0.75],
                    [0.5, 2.7, 1.2],
                    [1.2, 3, 0.7],
                    [0, 3.2, 1],
                    [-0.2, 2.6, 0.9],
                ])
                    world.inked.blob(0.13, C.sun, dx, dy, dz, {
                        scale: [0.85, 1.2, 0.85],
                        facets: 2,
                    });
            },
            circles: [[0, 0, 0.6]],
        }),
    );

/** Two posts and a line of washing between them. */
export const washing = (
    x0: number,
    x1: number,
    z: number,
    h: number,
    seed = 1,
): Placed =>
    own(
        [(x0 + x1) / 2, z],
        lift(h, {
            draw({ inked, random }) {
                const w = x1 - x0;
                for (const side of [-1, 1])
                    inked.cyl(0.05, 0.06, 2.1, C.wood, (side * w) / 2, 0, 0);
                inked.box(w, 0.02, 0.02, C.ink, 0, 2, 0);
                const colors = [C.paper, C.blush, C.sun, C.sky, C.red, C.sage];
                for (let x = 0.5 - w / 2; x < w / 2 - 0.2; x += 0.62) {
                    const long = random(0.5, 0.95);
                    inked.box(
                        0.5,
                        long,
                        0.03,
                        colors[Math.floor(random(0, 6))],
                        x,
                        2 - long,
                        0,
                    );
                }
            },
            circles: [
                [(x0 - x1) / 2, 0, 0.08],
                [(x1 - x0) / 2, 0, 0.08],
            ],
        }),
        seed,
    );

/** A street lamp that burns in the evening. */
export const lampPost = (x: number, z: number, h: number): Placed =>
    own(
        [x, z],
        lift(h, {
            draw(world) {
                const { inked, glow } = world;
                inked.cyl(0.05, 0.08, 2.3, C.ink, 0, 0, 0, { sides: 8 });
                inked.add(new ConeGeometry(0.28, 0.22, 10), C.teal, {
                    pos: [0, 2.5, 0],
                });
                glow.cyl(0.14, 0.1, 0.18, C.glassLit, 0, 2.2, 0);
                createDraw(world, LOOK).shine(0, 0.03, 0.2, 1.3, 1.1);
            },
            circles: [[0, 0, 0.1]],
        }),
    );

/** A tap with a bucket under it. */
export const tap = (x: number, z: number, h: number): Placed =>
    own(
        [x, z],
        lift(h, {
            draw({ inked }) {
                inked.box(0.1, 0.8, 0.1, C.steel, 0, 0, 0);
                inked.cyl(0.035, 0.035, 0.24, C.steel, 0, 0.66, 0.12, {
                    rot: [Math.PI / 2, 0, 0],
                });
                inked.add(new TorusGeometry(0.07, 0.02, 6, 12), C.red, {
                    pos: [0, 0.86, 0.04],
                    rot: [Math.PI / 2, 0, 0],
                });
                inked.cyl(0.2, 0.15, 0.3, C.blue, 0, 0, 0.3);
                inked.cyl(0.17, 0.17, 0.02, C.sky, 0, 0.27, 0.3);
            },
            circles: [[0, 0.2, 0.24]],
        }),
    );

/** Real steps on a slope. You go up the slope itself, which lies in their middle. */
export const steps = ({ x0, x1, z0, z1, h }: Terrace, n = 8): Placed =>
    own([x0, (z0 + z1) / 2], {
        draw({ inked }) {
            const w = (x1 - x0) / n;
            for (let i = 0; i < n; i++)
                inked.box(
                    w + 0.01,
                    0.3,
                    z1 - z0 - 0.05,
                    i % 2 ? STONE : '#e4d3da',
                    (i + 0.5) * w,
                    h + ((i + 0.72) / n) * RISE - 0.3,
                    0,
                );
        },
    });
