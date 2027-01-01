/** The pieces only the island has. */
import {
    CircleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { newId } from '@/features/town/engine/batch';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { C, createDraw } from '@/features/town/kit/draw';
import { LOOK } from '@/features/town/kit/houses';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';

export const COLORS = {
    stone: '#e9d3c4',
    joint: '#c3a79f',
    brick: '#d9604f',
    brickDark: '#b8453c',
    grass: '#8fca74',
    grassDark: '#6fae5c',
    sea: '#5bb7cf',
    foam: '#c9eef2',
    rock: '#a888b4',
    plank: '#c98f62',
    horn: '#f0e6d8',
    gold: '#f0b93f',
    mist: '#d9cdea',
};
const { stone, joint, brick, brickDark, grass, grassDark, rock, plank, horn } =
    COLORS;

const size = ([x0, x1, z0, z1]: Area) =>
    ({ w: x1 - x0, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }) as const;

/** Flat stones, in rings around nothing in particular. */
export const stones = (area: Area, color = joint): Placed =>
    drawn(
        ({ ticks, random }) => {
            const [x0, x1, z0, z1] = area;
            let row = 0;
            for (let z = z0 + 0.5; z < z1; z += 0.9, row++)
                for (
                    let x = x0 + (row % 2) * 0.7 + random(0, 0.3);
                    x < x1 - 1;
                ) {
                    const w = random(0.9, 1.6);
                    ticks.box(
                        w - 0.12,
                        0.004,
                        0.022,
                        color,
                        x + w / 2,
                        0.006,
                        z,
                    );
                    if (random() > 0.3)
                        ticks.box(
                            0.022,
                            0.004,
                            0.7,
                            color,
                            x + w,
                            0.006,
                            z + 0.45,
                        );
                    x += w;
                }
        },
        [0, 0],
        Math.round(area[0] * 3 + 5),
    );

/** Red bricks in the ground. */
export const bricks = (area: Area): Placed[] => [
    drawn(({ ticks }) => {
        const { w, d, x, z } = size(area);
        ticks.box(w, 0.004, d, brick, x, 0.008, z);
        for (let row = 0; row * 0.32 < d - 0.1; row++) {
            const at = area[2] + row * 0.32;
            ticks.box(w, 0.005, 0.025, brickDark, x, 0.011, at);
            for (let i = 0.3 + (row % 2) * 0.3; i < w; i += 0.6)
                ticks.box(
                    0.025,
                    0.005,
                    0.32,
                    brickDark,
                    area[0] + i,
                    0.011,
                    at + 0.16,
                );
        }
    }),
];

/** Grass with a soft edge, and blades that stand up. */
export const lawn = (area: Area, blades = 26, seed = 3): Placed =>
    drawn(
        ({ ticks, inked, random }) => {
            const { w, d, x, z } = size(area);
            ticks.box(w, 0.004, d, grass, x, 0.01, z);
            for (let i = 0; i < w * 1.3; i++)
                ticks.add(new CircleGeometry(random(0.25, 0.45), 10), grass, {
                    pos: [
                        random(area[0], area[1]),
                        0.012,
                        i % 2 ? area[2] + 0.02 : area[3] - 0.02,
                    ],
                    rot: [-Math.PI / 2, 0, 0],
                });
            for (let i = 0; i < blades; i++) {
                const [bx, bz] = [
                    random(area[0] + 0.3, area[1] - 0.3),
                    random(area[2] + 0.3, area[3] - 0.3),
                ];
                const id = newId();
                for (const lean of [-0.35, 0, 0.35])
                    inked.add(
                        new ConeGeometry(0.035, 0.24, 4),
                        i % 3 ? grassDark : C.leaf,
                        {
                            pos: [bx + lean * 0.14, 0.11, bz],
                            rot: [0, 0, -lean],
                            id,
                        },
                    );
                if (i % 5 === 0)
                    inked.blob(
                        0.05,
                        i % 2 ? C.paper : C.sun,
                        bx + 0.12,
                        0.17,
                        bz,
                        { facets: 0 },
                    );
            }
        },
        [0, 0],
        seed,
    );

/** Flowers in a low stone frame. Nobody walks through. */
export const bed = (area: Area, seed = 1): Placed => {
    const { w, d, x, z } = size(area);
    return own(
        [x, z],
        {
            draw({ inked, random }) {
                inked.box(w, 0.28, d, stone, 0, 0, 0);
                inked.box(w - 0.2, 0.06, d - 0.2, '#9a6a58', 0, 0.26, 0);
                for (let i = -w / 2 + 0.3; i < w / 2 - 0.2; i += 0.42)
                    for (let j = -d / 2 + 0.28; j < d / 2 - 0.15; j += 0.42) {
                        inked.blob(
                            random(0.17, 0.25),
                            random() > 0.5 ? C.leaf : C.leafDark,
                            i,
                            0.42,
                            j,
                            { facets: 0 },
                        );
                        if (random() > 0.35)
                            inked.blob(
                                0.08,
                                [C.pink, '#f05a9a', C.sun, C.paper][
                                    Math.floor(random(0, 4))
                                ],
                                i + random(-0.1, 0.1),
                                random(0.58, 0.66),
                                j + 0.08,
                                { facets: 0 },
                            );
                    }
            },
            boxes: [[-w / 2, w / 2, -d / 2, d / 2, 0.7]],
        },
        seed,
    );
};

/** A low hedge along x or z. */
export const hedge = (area: Area, h = 0.62): Placed => {
    const { w, d, x, z } = size(area);
    return own(
        [x, z],
        {
            draw({ inked, random }) {
                inked.box(w, h, d, C.leaf, 0, 0, 0);
                const long = Math.max(w, d);
                for (let i = -long / 2 + 0.15; i < long / 2; i += 0.36) {
                    const [a, b] = w > d ? [i, 0] : [0, i];
                    inked.blob(
                        0.19,
                        random() > 0.4 ? C.leafDark : C.leaf,
                        a,
                        h,
                        b,
                        { scale: [1.1, 0.6, 1.1], facets: 0 },
                    );
                    if (random() > 0.72)
                        inked.blob(0.07, '#f05a9a', a, h + 0.12, b + 0.1, {
                            facets: 0,
                        });
                }
            },
            boxes: [[-w / 2, w / 2, -d / 2, d / 2, h + 0.2]],
        },
        Math.round(x * 3 + z),
    );
};

/** Boards, and the posts they lie on. */
export const planks = (
    area: Area,
    along: 'x' | 'z' = 'z',
    color = '#94613f',
): Placed =>
    drawn(({ ticks }) => {
        const [x0, x1, z0, z1] = area;
        const { w, d, x, z } = size(area);
        if (along === 'z')
            for (let a = x0 + 0.45; a < x1; a += 0.45)
                ticks.box(0.03, 0.004, d, color, a, 0.006, z);
        else
            for (let a = z0 + 0.45; a < z1; a += 0.45)
                ticks.box(w, 0.004, 0.03, color, x, 0.006, a);
    });

/** Mooring posts with a rope, along x. They keep you out of the water. */
export const ropes = (x0: number, x1: number, z: number): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            const n = Math.max(1, Math.round(w / 2));
            for (let i = 0; i <= n; i++) {
                const x = -w / 2 + (i * w) / n;
                inked.cyl(0.11, 0.13, 0.85, C.wood, x, -0.2, 0, { sides: 9 });
                inked.cyl(0.13, 0.13, 0.07, '#8a5a3c', x, 0.64, 0, {
                    sides: 9,
                });
                if (i < n)
                    inked.tube(
                        [
                            [x, 0.5, 0],
                            [x + w / n / 2, 0.3, 0],
                            [x + w / n, 0.5, 0],
                        ],
                        0.03,
                        '#f0dcb4',
                    );
            }
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.12, 0.12, 0.7]],
    });
/** The same along z. */
export const ropesZ = (x: number, z0: number, z1: number): Placed => ({
    ...ropes(z0, z1, 0),
    at: [x, (z0 + z1) / 2],
    turn: 1,
});

/** Opens downwards, like a big metal flower. */
export function drawHorn(
    { inked, ticks }: Pick<World, 'inked' | 'ticks'>,
    x: number,
    y: number,
    z: number,
    { s = 1, turn = 0, tilt = 0.25, color = horn } = {},
) {
    inked.at(x, y, z, turn, () => {
        inked.cyl(
            0.1 * s,
            0.1 * s,
            0.22 * s,
            '#8d8496',
            0,
            -0.11 * s,
            -0.1 * s,
            {
                rot: [Math.PI / 2, 0, 0],
                sides: 10,
            },
        );
        inked.add(new ConeGeometry(0.34 * s, 0.55 * s, 16, 1), color, {
            pos: [0, 0, 0.24 * s],
            rot: [-Math.PI / 2 + tilt, 0, 0],
        });
        ticks.add(new CircleGeometry(0.27 * s, 16), '#6b5a70', {
            pos: [
                0,
                -0.275 * s * Math.sin(tilt),
                0.24 * s + 0.285 * s * Math.cos(tilt),
            ],
            rot: [tilt, 0, 0],
        });
        inked.add(new TorusGeometry(0.34 * s, 0.03 * s, 6, 20), color, {
            pos: [
                0,
                -0.275 * s * Math.sin(tilt),
                0.24 * s + 0.275 * s * Math.cos(tilt),
            ],
            rot: [tilt, 0, 0],
        });
    });
}
/** A small loudspeaker on a pole. */
export const speaker = ({ x, z }: Spot): Placed =>
    own([x, z], {
        draw(world) {
            world.inked.cyl(0.05, 0.07, 1.9, '#8d8496', 0, 0, 0, { sides: 8 });
            world.inked.cyl(0.18, 0.2, 0.12, stone, 0, 0, 0, { sides: 10 });
            drawHorn(world, 0, 1.95, 0, { s: 0.85, turn: 0.2 });
        },
        circles: [[0, 0, 0.16]],
    });
/** The mast in the middle of the square. */
export const mast = ({ x, z }: Spot): Placed =>
    own([x, z], {
        draw(world) {
            const { inked } = world;
            inked.cyl(1, 1.1, 0.3, stone, 0, 0, 0, { sides: 14 });
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                inked.blob(
                    0.2,
                    i % 3 ? C.leaf : '#f05a9a',
                    Math.sin(a) * 0.78,
                    0.42,
                    Math.cos(a) * 0.78,
                    {
                        facets: 0,
                    },
                );
            }
            inked.cyl(0.11, 0.17, 5.4, horn, 0, 0.3, 0, { sides: 10 });
            for (const [i, turn] of [-0.6, 0.6, 2.2, -2.2].entries())
                drawHorn(
                    world,
                    Math.sin(turn) * 0.34,
                    4.7 + (i % 2) * 0.55,
                    Math.cos(turn) * 0.34,
                    {
                        s: 1.9,
                        turn,
                    },
                );
        },
        circles: [[0, 0, 1.05]],
    });

export const bench = (x: number, z: number, turn = 0): Placed => ({
    ...own([x, z], {
        draw({ inked }) {
            for (const y of [0.42, 0.66, 0.86])
                inked.box(
                    1.5,
                    0.08,
                    y > 0.5 ? 0.06 : 0.42,
                    C.wood,
                    0,
                    y,
                    y > 0.5 ? -0.2 : 0,
                );
            for (const side of [-1, 1])
                inked.box(0.08, 0.9, 0.4, '#6b5a70', side * 0.62, 0, -0.04);
        },
        boxes: [[-0.75, 0.75, -0.25, 0.25, 0.9]],
    }),
    turn,
});

export const lamp = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, glow }) {
            inked.cyl(0.05, 0.08, 2.1, '#5c4a66', 0, 0, 0, { sides: 8 });
            glow.add(new SphereGeometry(0.17, 12, 8), '#ffe3a0', {
                pos: [0, 2.25, 0],
            });
            inked.add(new ConeGeometry(0.22, 0.16, 8), '#5c4a66', {
                pos: [0, 2.45, 0],
            });
        },
        circles: [[0, 0, 0.1]],
    });

export const tree = (
    x: number,
    z: number,
    s = 1,
    blossom = false,
    seed = 1,
): Placed =>
    own(
        [x, z],
        {
            draw(world) {
                createDraw(world, LOOK).tree(0, 0, 0, s, blossom);
            },
            circles: [[0, 0, 0.5 * s]],
        },
        seed,
    );

/** Rocks along the edge of the island. Only to be seen. */
export const cliffs = (x0: number, x1: number, z: number, deep = 1.6): Placed =>
    drawn(
        ({ inked, random }) => {
            const id = newId();
            for (let x = x0; x < x1; x += 1.3)
                inked.blob(
                    random(0.9, 1.3),
                    x % 3 < 1.5 ? rock : '#9478a4',
                    x,
                    -deep * 0.72,
                    z + random(-0.1, 0.35),
                    {
                        scale: [1.1, 1, 0.8],
                        facets: 1,
                        id,
                    },
                );
        },
        [0, 0],
        Math.round(x0 + z * 5),
    );

/** Water all around, with a few white lines on it. */
export const sea = (x0 = -60, x1 = 110): Placed[] => [
    ground(x0, x1, -60, 60, { h: -1.1, walkable: false, color: COLORS.sea }),
    drawn(
        ({ ticks, random }) => {
            for (let i = 0; i < 90; i++)
                ticks.box(
                    random(0.5, 1.9),
                    0.004,
                    0.06,
                    COLORS.foam,
                    random(x0 + 30, x1 - 30),
                    -1.07,
                    random(-24, 30),
                );
        },
        [0, 0],
        8,
    ),
];

/** The ferry that brought you here. */
export const boat = (x: number, z: number): Placed =>
    drawn(
        ({ inked, glow }) => {
            inked.add(
                new SphereGeometry(
                    1,
                    18,
                    8,
                    0,
                    Math.PI * 2,
                    Math.PI / 2,
                    Math.PI / 2,
                ),
                '#d8433f',
                {
                    pos: [0, 0.15, 0],
                    scale: [3.3, 1.4, 1.25],
                },
            );
            inked.box(5.4, 0.16, 2, C.paper, 0, 0.12, 0);
            inked.box(3.2, 1, 1.5, C.paper, -0.2, 0.28, 0);
            for (let i = 0; i < 4; i++)
                glow.box(
                    0.5,
                    0.46,
                    0.05,
                    '#bfe2f0',
                    -1.3 + i * 0.74,
                    0.62,
                    0.76,
                );
            inked.box(3.5, 0.12, 1.8, '#3f8f95', -0.2, 1.28, 0);
            inked.box(1.3, 0.7, 1.1, C.paper, -0.5, 1.4, 0);
            inked.box(1.5, 0.1, 1.3, '#3f8f95', -0.5, 2.1, 0);
            inked.cyl(0.2, 0.22, 0.7, '#d8433f', 0.8, 1.4, 0);
        },
        [x, z],
    );

/** A bell in a wooden frame. The bell itself swings: each chapter draws that. */
export const bellFrame = ({ x, z }: Spot): Placed =>
    own([x, z], {
        draw({ inked }) {
            for (const side of [-1, 1])
                inked.cyl(0.08, 0.1, 2.5, C.wood, side * 0.62, 0, 0, {
                    sides: 8,
                });
            inked.box(1.6, 0.14, 0.2, C.wood, 0, 2.42, 0);
            inked.add(new ConeGeometry(1.1, 0.4, 4), '#c9645a', {
                pos: [0, 2.76, 0],
                rot: [0, Math.PI / 4, 0],
                scale: [1, 1, 0.6],
            });
        },
        circles: [
            [-0.62, 0, 0.12],
            [0.62, 0, 0.12],
        ],
    });

/** Umbrellas that nobody needs on a day like this. */
export const umbrellaStand = ({ x, z }: Spot): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(0.34, 0.28, 0.5, C.wood, 0, 0, 0, { sides: 12 });
            inked.cyl(0.36, 0.36, 0.05, '#8a5a3c', 0, 0.45, 0, { sides: 12 });
            for (const [dx, dz, color, lean] of [
                [-0.12, 0.04, C.red, 0.12],
                [0.13, 0.02, C.blue, -0.14],
                [0, -0.12, C.sun, 0.02],
            ] as const) {
                inked.add(new ConeGeometry(0.1, 0.75, 8), color, {
                    pos: [dx, 0.82, dz],
                    rot: [Math.PI, 0, lean],
                });
                inked.cyl(0.02, 0.02, 0.3, C.ink, dx + lean * -0.4, 1.15, dz, {
                    sides: 6,
                });
            }
        },
        circles: [[0, 0, 0.34]],
    });

/** A board with pictures of rules: a sheep, hands, a note, an umbrella. */
export const ruleBoard = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked, ticks }) {
            for (const side of [-1, 1]) {
                inked.cyl(0.1, 0.12, 2.3, C.wood, side * 1.35, 0, 0, {
                    sides: 8,
                });
                inked.blob(0.14, C.wood, side * 1.35, 2.36, 0, { facets: 1 });
            }
            inked.box(2.7, 1.6, 0.12, C.wood, 0, 0.55, 0);
            inked.box(2.4, 1.3, 0.06, '#f6e3c0', 0, 0.7, 0.06);
            const front = 0.1;
            const ring = (
                cx: number,
                cy: number,
                r: number,
                arc = Math.PI * 2,
                turn = 0,
            ) =>
                ticks.add(new TorusGeometry(r, 0.018, 4, 20, arc), C.ink, {
                    pos: [cx, cy, front],
                    rot: [0, 0, turn],
                });
            // A sheep
            for (const [dx, dy] of [
                [-0.75, 1.68],
                [-0.58, 1.72],
                [-0.45, 1.64],
                [-0.6, 1.58],
            ])
                ring(dx, dy, 0.11);
            for (const dx of [-0.7, -0.5])
                ticks.box(0.03, 0.14, 0.01, C.ink, dx, 1.36, front);
            // Two hands
            for (const cx of [0.35, 0.8]) {
                ring(cx, 1.5, 0.12);
                for (let i = 0; i < 4; i++)
                    ticks.box(
                        0.035,
                        0.2,
                        0.01,
                        C.ink,
                        cx - 0.09 + i * 0.06,
                        1.62,
                        front,
                    );
            }
            // No music
            ring(-0.68, 0.92, 0.08);
            ticks.box(0.03, 0.34, 0.01, C.ink, -0.6, 0.92, front);
            ticks.box(0.03, 0.6, 0.01, C.red, -0.6, 0.78, front + 0.005, {
                rot: [0, 0, 0.8],
            });
            // An umbrella
            ring(0.6, 0.98, 0.22, Math.PI);
            ticks.box(0.44, 0.02, 0.01, C.ink, 0.6, 0.97, front);
            ticks.box(0.02, 0.26, 0.01, C.ink, 0.6, 0.74, front);
        },
        boxes: [[-1.45, 1.45, -0.15, 0.15, 2.2]],
    });

/** The radio tower from outside, with its red light. Its door is to the south. */
export const towerOutside = ({ x, z }: Spot): Placed =>
    own([x, z - 3], {
        draw(world) {
            const { inked, glow } = world;
            let y = 0;
            for (let floor = 0; floor < 4; floor++) {
                const r = 2.9 - floor * 0.42;
                inked.cyl(
                    r - 0.1,
                    r,
                    3,
                    floor % 2 ? '#f0ddcf' : '#f7e9dc',
                    0,
                    y,
                    0,
                    { sides: 8 },
                );
                for (const a of [-0.78, 0, 0.78])
                    if (floor || a)
                        glow.box(
                            0.6,
                            1,
                            0.1,
                            '#ffe3a0',
                            Math.sin(a) * (r - 0.12),
                            y + 1,
                            Math.cos(a) * (r - 0.12),
                            {
                                rot: [0, a, 0],
                            },
                        );
                inked.cyl(r + 0.36, r + 0.3, 0.2, '#c9645a', 0, y + 2.95, 0, {
                    sides: 8,
                });
                y += 3.1;
            }
            for (const [dx, dz] of [
                [-0.7, -0.7],
                [0.7, -0.7],
                [-0.7, 0.7],
                [0.7, 0.7],
            ])
                inked.tube(
                    [
                        [dx, y, dz],
                        [dx * 0.5, y + 1.8, dz * 0.5],
                        [0, y + 3.4, 0],
                    ],
                    0.06,
                    '#d8433f',
                );
            glow.add(new SphereGeometry(0.3, 12, 9), '#ff5a5a', {
                pos: [0, y + 3.6, 0],
            });
            drawHorn(world, -1.2, y + 0.5, 0.9, { s: 2, turn: -0.5 });
            drawHorn(world, 1.2, y + 0.5, 0.9, { s: 2, turn: 0.5 });
        },
        boxes: [[-2.7, 2.7, -2.8, 2.5, 12]],
    });
/** The door of the tower, with a big lock. */
export const towerDoor = ({ x, z }: Spot): Placed =>
    own([x, z - 0.25], {
        draw({ inked }) {
            inked.box(1.8, 2.3, 0.3, '#d9b7a0', 0, 0, 0);
            inked.box(1.3, 2, 0.2, '#3f8f95', 0, 0, 0.14);
            for (const dx of [-0.32, 0.32])
                inked.box(0.46, 1.6, 0.06, '#56a9ae', dx, 0.2, 0.25);
            inked.box(0.34, 0.3, 0.12, C.sun, 0, 0.85, 0.32);
            inked.add(new TorusGeometry(0.11, 0.03, 6, 14, Math.PI), C.steel, {
                pos: [0, 1.15, 0.32],
            });
        },
        boxes: [[-0.9, 0.9, -0.2, 0.3, 2.3]],
    });

/** The clinic from outside: white walls, a red roof, a green leaf over the door. */
export const clinicOutside = (x0: number, x1: number, z: number): Placed =>
    own([(x0 + x1) / 2, z - 2.2], {
        draw(world) {
            const { inked, glow } = world;
            const w = x1 - x0;
            inked.box(w, 2.9, 4.4, '#fff3e4', 0, 0, 0);
            inked.box(w + 0.6, 0.3, 5, '#d9694f', 0, 2.9, 0);
            inked.box(w - 1, 0.5, 4, '#c95b44', 0, 3.2, 0);
            inked.box(w - 3, 0.5, 2.8, '#d9694f', 0, 3.7, 0);
            for (const dx of [-6.4, -4, 4, 6.4]) {
                inked.box(1.3, 1.3, 0.12, '#e8c9a8', dx, 0.85, 2.2);
                glow.box(1.05, 1.05, 0.1, '#ffe9b4', dx, 0.97, 2.26);
                inked.box(0.07, 1.05, 0.12, '#e8c9a8', dx, 0.97, 2.28);
            }
            inked.box(2.6, 3.3, 0.5, '#fff3e4', 0, 0, 2.3);
            inked.box(3, 0.24, 0.8, '#d9694f', 0, 3.3, 2.3);
            inked.box(1.5, 2.1, 0.1, '#3f8f6e', 0, 0, 2.55);
            inked.box(0.06, 2.1, 0.13, '#2f6e54', 0, 0, 2.56);
            inked.add(new SphereGeometry(0.3, 12, 8), C.leaf, {
                pos: [0, 2.75, 2.58],
                scale: [0.62, 1, 0.2],
                rot: [0, 0, -0.6],
            });
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -2.2, 2.4, 4]],
    });

export { plank };
