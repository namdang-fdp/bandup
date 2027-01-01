/**
 * The radio tower from inside. Its floors lie next to each other, each three metres higher than the
 * one before, so you climb while you go east and always see where you are. At the end is the top.
 */
import {
    CircleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Box, Place } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap } from '../../../street/chapter';
import { drawn, ground, own, solid } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { COLORS } from './parts';

/** From one floor to the next, along x and up. */
export const STEP = 16;
export const WIDE = 10;
export const UP = 3;
export const DEEP = 4;
export const roomAt = (i: number): Area => [
    i * STEP,
    i * STEP + WIDE,
    -DEEP,
    DEEP,
];
export const stairsAt = (i: number): Area => [
    i * STEP + WIDE,
    (i + 1) * STEP,
    -1.3,
    1.3,
];
export const TOP_Y = 4 * UP;
/** Twenty metres across. */
export const TOP: Area = [64, 84, -9, 9];
export const MACHINE = { x: 74, y: TOP_Y, z: -5.6 };
/** Nobody walks into the drums. */
export const machineSolid: Box = [70, 78, -9, -4.1, TOP_Y + 3];

export const MIST: MoodLight = {
    sky: '#cdbfe6',
    ambient: '#d8cdf2',
    ambientPower: 0.7,
    sun: '#ffe2c0',
    sunPower: 0.52,
    sunAt: [-8, 15, 12],
    lamp: 0.35,
    stars: 0,
    paint: '#f6eefc',
};

const SHADES = ['#f3dccb', '#e5d3ea', '#f2e3c2', '#d3e6df'];
const FLOORS = ['#c99a78', '#a88fb4', '#c9a86a', '#8fb3a6'];

/** A wall that stands on a floor of its own height. */
const wall = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    h: number,
    color: string,
): Placed => {
    const [w, d] = [x1 - x0, z1 - z0];
    return own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw({ inked }) {
            inked.box(w, h, d, color, 0, y, 0);
            inked.box(w + 0.08, 0.1, d + 0.08, C.cream, 0, y + h, 0);
        },
        boxes: [[-w / 2, w / 2, -d / 2, d / 2, y + h]],
    });
};
/** Bars you can hold on to. */
const rail = (
    x0: number,
    x1: number,
    z: number,
    from: number,
    to = from,
): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            const n = Math.round(w / 0.8);
            for (let i = 0; i <= n; i++)
                inked.cyl(
                    0.05,
                    0.06,
                    0.85,
                    COLORS.gold,
                    -w / 2 + (i * w) / n,
                    from + ((to - from) * i) / n,
                    0,
                    { sides: 7 },
                );
            inked.tube(
                [
                    [-w / 2, from + 0.86, 0],
                    [0, (from + to) / 2 + 0.86, 0],
                    [w / 2, to + 0.86, 0],
                ],
                0.06,
                COLORS.gold,
            );
        },
        boxes: [
            [(x0 - x1) / 2, (x1 - x0) / 2, -0.1, 0.1, Math.max(from, to) + 0.9],
        ],
    });

function room(i: number, through = false): Placed[] {
    const [x0, x1, z0, z1] = roomAt(i);
    const y = i * UP;
    const shade = SHADES[i];
    const gap = 0.95;
    const side = (x: number, open: boolean) =>
        open
            ? [
                  wall(x - 0.1, x + 0.1, z0, -gap, y, 2.5, shade),
                  wall(x - 0.1, x + 0.1, gap, z1 - 1.4, y, 2.5, shade),
                  wall(x - 0.1, x + 0.1, z1 - 1.4, z1, y, 0.55, shade),
              ]
            : [
                  wall(x - 0.1, x + 0.1, z0, z1 - 1.4, y, 2.5, shade),
                  wall(x - 0.1, x + 0.1, z1 - 1.4, z1, y, 0.55, shade),
              ];
    return [
        ground(x0, x1, z0, z1, { h: y || 0.02, color: FLOORS[i] }),
        drawn(({ ticks }) => {
            for (let z = z0 + 0.6; z < z1; z += 0.62)
                ticks.box(
                    WIDE,
                    0.004,
                    0.022,
                    '#7d5a6a',
                    (x0 + x1) / 2,
                    y + 0.025,
                    z,
                );
        }),
        wall(x0 - 0.1, x1 + 0.1, z0 - 0.2, z0, y, 2.9, shade),
        wall(x0 - 0.1, x1 + 0.1, z1, z1 + 0.15, y, 0.4, shade),
        ...side(x0, through || (i > 0 && i !== 3)),
        ...side(x1, through || i !== 2),
        // Outside: windows in the part below, and a belt of red tiles
        drawn(
            ({ inked, glow }) => {
                if (!i) return;
                for (let k = 0; k < i; k++)
                    for (const dx of [-3, 0, 3]) {
                        inked.box(
                            1.1,
                            1.5,
                            0.08,
                            '#8a6a8a',
                            dx,
                            k * UP + 0.7,
                            0.02,
                        );
                        glow.box(
                            0.85,
                            1.25,
                            0.06,
                            '#ffe3a0',
                            dx,
                            k * UP + 0.82,
                            0.06,
                        );
                    }
                for (let k = 1; k <= i; k++)
                    inked.box(
                        WIDE + 0.5,
                        0.22,
                        0.35,
                        '#c9645a',
                        0,
                        k * UP - 0.32,
                        0.1,
                    );
            },
            [(x0 + x1) / 2, z1 + 0.05],
        ),
        // Old pictures and a number, painted by Mr. Kien
        drawn(
            ({ inked, sign }) => {
                inked.box(0.95, 0.75, 0.06, C.cream, 0, y + 1.9, 0);
                sign(`${i + 1}`, 0.6, 0.6, 0, y + 2.28, 0.05, {
                    background: '#fff4e6',
                    color: '#ba4374',
                });
            },
            [x0 + 0.95, z0 + 0.05],
        ),
        // Blankets, where the wind throws you
        drawn(
            ({ inked }) => {
                for (const [dx, dz, w, color, h] of [
                    [0, 0, 1.3, '#f0a875', 0.16],
                    [0.1, 0.1, 1.15, '#8fb7e6', 0.3],
                    [-0.05, 0, 1.2, '#e9a9bd', 0.42],
                ] as const)
                    inked.box(w, 0.13, 1, color, dx, y + h - 0.14, dz, {
                        rot: [0, dx * 2, 0],
                    });
            },
            [x0 + 0.8, z1 - 0.85],
        ),
    ];
}
function stairs(i: number): Placed[] {
    const [x0, x1, z0, z1] = stairsAt(i);
    const n = 12;
    const from = i * UP;
    return [
        ...Array.from({ length: n }, (_, k) =>
            ground(
                x0 + ((x1 - x0) * k) / n,
                x0 + ((x1 - x0) * (k + 1)) / n,
                z0,
                z1,
                {
                    h: from + (UP * (k + 1)) / n,
                    color: k % 2 ? '#b98a72' : '#c99a80',
                },
            ),
        ),
        rail(x0, x1, z0 - 0.1, from, from + UP),
        rail(x0, x1, z1 + 0.1, from, from + UP),
    ];
}

const clouds: readonly Placed[] = Array.from({ length: 30 }, (_, i) =>
    drawn(
        ({ inked, random }) => {
            for (let k = 0; k < 4; k++)
                inked.blob(
                    random(1.6, 2.9),
                    i % 3 ? '#e9e0f6' : '#f6effc',
                    k * 2.1 - 3,
                    random(-0.4, 0.5),
                    random(-0.6, 0.6),
                    {
                        scale: [1.35, 0.5, 0.9],
                        facets: 1,
                    },
                );
        },
        [
            -14 + (i % 15) * 7.4,
            i < 15 ? 9.5 + (i % 3) * 2.2 : -13 - (i % 4) * 2.6,
        ],
        i + 3,
    ),
);

const [TX0, TX1, TZ0, TZ1] = TOP;
const roofTop: readonly Placed[] = [
    ground(...TOP, { h: TOP_Y, color: '#c8b2d4' }),
    drawn(({ ticks }) => {
        for (const r of [3, 5.4, 7.8])
            for (let i = 0; i < 40; i++) {
                const a = (i / 40) * Math.PI * 2;
                ticks.box(
                    0.045,
                    0.004,
                    r * 0.13,
                    '#9f86b0',
                    74 + Math.cos(a) * r,
                    TOP_Y + 0.006,
                    Math.sin(a) * r,
                    { rot: [0, -a, 0] },
                );
            }
    }),
    rail(TX0, TX1, TZ0 + 0.1, TOP_Y),
    rail(TX0, TX1, TZ1 - 0.1, TOP_Y),
    ...[
        [TX0 + 0.1, TZ0, -1.3],
        [TX0 + 0.1, 1.3, TZ1],
        [TX1 - 0.1, TZ0, TZ1],
    ].map(([x, z0, z1]) => ({
        ...rail(z0, z1, 0, TOP_Y),
        at: [x, (z0 + z1) / 2] as const,
        turn: 1,
    })),
    drawn(
        ({ inked, glow }) => {
            for (const dx of [-6, 0, 6])
                for (const k of [0, 1, 2, 3]) {
                    inked.box(1.3, 1.6, 0.08, '#8a6a8a', dx, k * UP + 0.7, 0);
                    glow.box(
                        1.05,
                        1.35,
                        0.06,
                        '#ffe3a0',
                        dx,
                        k * UP + 0.82,
                        0.05,
                    );
                }
            for (const k of [1, 2, 3, 4])
                inked.box(20.6, 0.24, 0.4, '#c9645a', 0, k * UP - 0.4, 0.1);
        },
        [74, TZ1 + 0.03],
    ),
    // The mast with its red light
    drawn(
        ({ inked, glow }) => {
            for (const [dx, dz] of [
                [-0.7, -0.7],
                [0.7, -0.7],
                [-0.7, 0.7],
                [0.7, 0.7],
            ])
                inked.tube(
                    [
                        [dx, TOP_Y, dz],
                        [dx * 0.5, TOP_Y + 3, dz * 0.5],
                        [0, TOP_Y + 5.6, 0],
                    ],
                    0.08,
                    '#d8433f',
                );
            glow.add(new SphereGeometry(0.34, 12, 9), '#ff5a5a', {
                pos: [0, TOP_Y + 5.9, 0],
            });
        },
        [82.4, -7.4],
    ),
];

/** Where the people of the island act out what they have heard, far below. */
export const PLAZA: Area = [67, 81, 24, 33];
const plaza: readonly Placed[] = [
    ground(...PLAZA, { h: 0.02, walkable: false, color: COLORS.stone }),
    drawn(
        ({ inked }) => {
            inked.cyl(0.9, 1, 0.3, COLORS.stone, 0, 0, 0, { sides: 14 });
            inked.cyl(0.11, 0.15, 3.6, '#f0e6d8', 0, 0.3, 0, { sides: 10 });
            for (const a of [-0.6, 0.6])
                inked.add(new ConeGeometry(0.5, 0.8, 14), '#f0e6d8', {
                    pos: [Math.sin(a) * 0.6, 3.6, 0.4],
                    rot: [-Math.PI / 2 + 0.2, a, 0],
                });
        },
        [74, 25.4],
    ),
];

type Options = {
    at: Place['spawn'];
    add?: readonly Placed[];
    groups?: readonly Group[];
    intro?: StreetMap['intro'];
    mood?: MoodLight;
    /** All the way down on foot: stairs instead of the rope, and a door out of the first floor. */
    through?: boolean;
};
export function tower({
    at,
    add = [],
    groups = [],
    intro,
    mood = MIST,
    through = false,
}: Options): StreetMap {
    const all: readonly Group[] = [
        {
            key: 'always',
            list: [
                ground(-60, 150, -60, 70, {
                    h: -1.4,
                    walkable: false,
                    color: '#f3ebff',
                }),
                ...(through ? clouds.filter(({ at: [x] }) => x > 4) : clouds),
                ...[0, 1, 2, 3].flatMap((i) => room(i, through)),
                ...(through ? [0, 1, 2, 3] : [0, 1, 3]).flatMap(stairs),
                ...roofTop,
                ...plaza,
                // The rope outside, from the window up to the fourth floor
                drawn(
                    ({ inked, ticks }) => {
                        inked.tube(
                            [
                                [-2.6, 3 * UP + 1.6, -2.9],
                                [0, 3 * UP + 1.2, -2.7],
                                [2.6, 3 * UP + 1.9, -2.9],
                            ],
                            0.05,
                            '#f0dcb4',
                        );
                        ticks.add(new CircleGeometry(0.1, 8), C.ink, {
                            pos: [0, 0, 0],
                        });
                        inked.add(
                            new TorusGeometry(0.2, 0.04, 5, 12),
                            COLORS.gold,
                            { pos: [2.7, 3 * UP + 1.9, -2.9] },
                        );
                    },
                    [2 * STEP + WIDE + 3, 0],
                ),
                ...add,
            ],
        },
        ...groups,
    ];
    return {
        place: toPlace(
            all.flatMap(({ list }) => list),
            at,
        ),
        groups: all,
        rooms: [],
        roofs: [],
        toys: [],
        puddles: [[-50, -50, 0.5]],
        sheets: [],
        crates: [],
        lamps: [{ x: -50, z: -50 }],
        shines: [],
        middle: 0,
        dry: true,
        mood,
        intro,
    };
}
/** Something that only blocks, on a floor. */
export const block = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
): Placed => solid(x0, x1, z0, z1, y + 1);
