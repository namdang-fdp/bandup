/*
 * The radio station, in metres, seen from above: 50 by 24. In the west the lobby, in the north the
 * studio behind its window and the room with the switches, in the middle the hall, in the south the
 * store with everything that was ever printed.
 */
import type { Box } from '@/features/town/engine/walk';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import { TorusGeometry } from 'three';
import type { Group, StreetMap } from '../../../street/chapter';
import { drawn, ground, own, wallX, wallZ } from '../../../street/data/parts';
import { ball } from '../../../street/engine/models';
import type { Area, Spot } from '../../../street/logic/spot';
import { CREAM, INK } from './pieces';

export const LOBBY: Area = [0, 13, -5, 11];
export const STUDIO: Area = [13, 33, -13, -5];
export const POWER: Area = [33, 50, -13, -5];
export const HALL: Area = [13, 50, -5, 0];
export const STORE: Area = [13, 50, 0, 11];

const WALL = '#7a5a8c';
const PAPER = ['#fff6e2', '#f1e2c6', '#e8d9ee', '#fffaf2'];

export const IN = {
    /** Where you come in, and where a paper plane lands. */
    door: { x: 1.3, z: 3, face: Math.PI / 2, yaw: 0 },
    landing: { x: 4.6, z: 4.6 },
    letters: { x: 12.3, z: 3.6 },
    studioDoor: { x: 15.8, z: -5 },
    desk: { x: 17.6, z: -7.6 },
    /** In the middle of the studio, where the news is played with paper. */
    stage: { x: 24, z: -8 },
    vent: { x: 31.6, z: -12.7 },
} as const;
/** Six lines hang on the wall behind the stage. */
export const socketAt = (i: number): Spot => ({ x: 15 + i * 3, z: -12.7 });

/** Walls, as boxes: you do not look over them, and neither does anybody else. */
const walls: readonly (readonly [Area, h: number, color?: string])[] = [
    // Around the house
    [[0, 13, -5.1, -4.9], 2.5],
    [[13, 50, -13.1, -12.9], 2.5, '#8c5f86'],
    [[12.9, 13.1, -13, -5], 2.5, '#8c5f86'],
    [[49.9, 50.1, -13, 11], 1.6],
    [[-0.1, 0.1, -5, 2], 1.9],
    [[-0.1, 0.1, 4, 11], 1.9],
    [[-0.1, 50, 10.9, 11.1], 0.5],
    // The switches
    [[32.9, 33.1, -13, -5], 1.3],
    // The hall
    [[13, 14.9, -5.1, -4.9], 0.95],
    [[31, 40, -5.1, -4.9], 0.95],
    [[42, 50, -5.1, -4.9], 0.95],
    [[12.9, 13.1, -5, -4.2], 0.95],
    [[12.9, 13.1, -0.8, 11], 0.95],
    [[13, 16, -0.1, 0.1], 0.95],
    [[18.2, 30, -0.1, 0.1], 0.95],
    [[32.2, 45, -0.1, 0.1], 0.95],
    [[47.2, 50, -0.1, 0.1], 0.95],
];
/** You look through this one. */
const GLASS: Box = [16.7, 31, -5.1, -4.9, 1];
export const STUDIO_DOOR: Box = [14.9, 16.7, -5.1, -4.9, 2];

const shelves: readonly Area[] = [20.5, 24.6, 28.3, 34.2, 38, 42.2].flatMap(
    (x) => [
        [x - 0.45, x + 0.45, 1.7, 4.5] as const,
        [x - 0.45, x + 0.45, 6.7, 9.7] as const,
    ],
);
/** Heaps of old newspapers, high enough for a rabbit. */
const heaps: readonly Spot[] = [
    { x: 21.6, z: -0.75 },
    { x: 24.4, z: -4.2 },
    { x: 33.6, z: -0.75 },
    { x: 38.4, z: -4.2 },
    { x: 43.6, z: -0.75 },
    { x: 8.6, z: 8.4 },
    { x: 7.4, z: -3.9 },
    { x: 37, z: -9.4 },
    { x: 43.4, z: -7.4 },
];
const heapBox = ({ x, z }: Spot): Box => [
    x - 0.5,
    x + 0.5,
    z - 0.45,
    z + 0.45,
    1.35,
];
const COUNTER: Box = [4.4, 7.6, 0.2, 1.2, 1.05];
const SOFA: Box = [1, 3.4, 6.5, 7.5, 0.9];
/** Nobody sees through or over these. */
export const SCREENS: readonly Box[] = [
    ...walls.map(([[x0, x1, z0, z1], h]): Box => [x0, x1, z0, z1, h]),
    ...shelves.map(([x0, x1, z0, z1]): Box => [x0, x1, z0, z1, 1.9]),
    ...heaps.map(heapBox),
    COUNTER,
    SOFA,
];
/** What stands in the way of somebody who walks by themselves. */
export const BLOCKS: readonly Box[] = [
    ...SCREENS,
    GLASS,
    STUDIO_DOOR,
    [IN.desk.x - 1.1, IN.desk.x + 1.1, IN.desk.z + 0.1, IN.desk.z + 0.9, 1],
    [11.8, 12.9, 3, 4.2, 1.3],
];
/** Corners and doorways, for the ways of the one who eats paper. */
export const CORNERS: readonly Spot[] = [
    { x: 11.3, z: -2.5 },
    { x: 10.3, z: 5.4 },
    { x: 9.4, z: 1.8 },
    { x: 3, z: 2.6 },
    { x: 4.6, z: 5 },
    { x: 4.4, z: 9.4 },
    { x: 10.8, z: 9.4 },
    { x: 3, z: -2.6 },
    { x: 14.3, z: -2.5 },
    { x: 17.1, z: -2.5 },
    { x: 27, z: -2.5 },
    { x: 31.1, z: -2.5 },
    { x: 41, z: -2.5 },
    { x: 46.1, z: -2.5 },
    { x: 41, z: -6.2 },
    { x: 41, z: -10.5 },
    { x: 46.6, z: -6.2 },
    ...[17.1, 22.5, 26.4, 31.1, 36.1, 40.1, 46.1].flatMap((x) => [
        { x, z: 0.9 },
        { x, z: 5.6 },
        { x, z: 10.2 },
    ]),
];

const printed: Record<'paper' | 'strip', readonly string[]> = {
    paper: PAPER,
    strip: [C.pink, C.teal, C.sun],
};

const paperShelf = (area: Area, seed: number): Placed => {
    const [x0, x1, z0, z1] = area;
    const [w, d] = [x1 - x0, z1 - z0];
    return own(
        [(x0 + x1) / 2, (z0 + z1) / 2],
        {
            draw({ inked, ticks, random }) {
                for (const z of [-0.5, 0, 0.5])
                    inked.box(w, 1.95, 0.07, C.wood, 0, 0, z * (d - 0.08));
                for (let row = 0; row < 4; row++) {
                    const y = 0.06 + row * 0.6;
                    inked.box(w, 0.06, d, C.wood, 0, y, 0);
                    for (let z = 0.3 - d / 2; z < d / 2 - 0.2; z += 0.46) {
                        if (random() < 0.12) continue;
                        const h = random(0.2, row === 3 ? 0.3 : 0.46);
                        inked.box(
                            w * 0.82,
                            h,
                            0.4,
                            printed.paper[Math.floor(random(0, 4))],
                            random(-0.04, 0.04),
                            y + 0.06,
                            z,
                        );
                        for (let line = 0.06; line < h; line += 0.06)
                            ticks.box(
                                0.01,
                                0.012,
                                0.36,
                                '#b59ab8',
                                w * 0.42,
                                y + 0.06 + line,
                                z,
                            );
                    }
                }
            },
            boxes: [[-w / 2, w / 2, -d / 2, d / 2, 1.9]],
        },
        seed,
    );
};
const heap = ({ x, z }: Spot, seed: number): Placed =>
    own(
        [x, z],
        {
            draw({ inked, ticks, random }) {
                for (const [dx, h] of [
                    [-0.25, random(1.05, 1.35)],
                    [0.25, random(0.9, 1.3)],
                ])
                    for (let y = 0; y < h; y += 0.16) {
                        const turn = random(-0.16, 0.16);
                        const at = dx + random(-0.03, 0.03);
                        inked.box(
                            0.5,
                            0.15,
                            0.72,
                            printed.paper[Math.floor(random(0, 4))],
                            at,
                            y,
                            0,
                            { rot: [0, turn, 0] },
                        );
                        ticks.box(
                            0.3,
                            0.02,
                            0.01,
                            '#9a86a8',
                            at,
                            y + 0.06,
                            0.37,
                        );
                    }
            },
            boxes: [[-0.5, 0.5, -0.45, 0.45, 1.35]],
        },
        seed,
    );

const tiles = ([x0, x1, z0, z1]: Area, a: string, size = 1.25): Placed =>
    drawn(({ ticks }) => {
        for (let x = x0 + size; x < x1 - 0.1; x += size)
            ticks.box(0.018, 0.004, z1 - z0, a, x, 0.004, (z0 + z1) / 2);
        for (let z = z0 + size; z < z1 - 0.1; z += size)
            ticks.box(x1 - x0, 0.004, 0.018, a, (x0 + x1) / 2, 0.004, z);
    });
const scraps = ([x0, x1, z0, z1]: Area, n: number, seed: number): Placed =>
    drawn(
        ({ ticks, random }) => {
            for (let i = 0; i < n; i++)
                ticks.box(
                    random(0.1, 0.22),
                    0.006,
                    random(0.08, 0.18),
                    PAPER[i % 4],
                    random(x0 + 0.5, x1 - 0.5),
                    0.008,
                    random(z0 + 0.5, z1 - 0.5),
                    { rot: [0, random(0, 3), 0] },
                );
        },
        [0, 0],
        seed,
    );

const studio: readonly Placed[] = [
    drawn(({ inked, glow, ticks }) => {
        // The window to the hall, with its frame
        inked.box(14.3, 0.62, 0.2, WALL, 23.85, 0, -5);
        inked.box(14.3, 0.08, 0.3, C.wood, 23.85, 0.62, -5);
        for (let x = 16.8; x < 31.2; x += 2.84)
            inked.box(0.08, 0.75, 0.1, C.wood, x, 0.7, -5);
        inked.box(14.3, 0.08, 0.14, C.wood, 23.85, 1.45, -5);
        for (const x of [14.9, 16.7])
            inked.box(0.14, 2.1, 0.24, C.wood, x, 0, -5);
        // Soft walls, so nothing outside is heard
        for (let x = 14.1; x < 33; x += 1.5)
            for (const y of [0.15, 1.95])
                ticks.box(1.3, 0.42, 0.02, '#a3749c', x, y, -12.88);
        // The stage
        inked.cyl(2.9, 3, 0.09, '#c98f74', IN.stage.x, 0, IN.stage.z, {
            sides: 36,
        });
        // Her desk, the microphone, and a red light
        const { x, z } = IN.desk;
        inked.box(2.2, 0.08, 0.8, C.wood, x, 0.78, z + 0.5);
        for (const side of [-1, 1])
            inked.box(0.1, 0.78, 0.7, C.wood, x + side * 1, 0, z + 0.5);
        inked.cyl(0.11, 0.13, 0.05, INK, x + 0.45, 0.86, z + 0.45);
        inked.cyl(0.02, 0.02, 0.36, INK, x + 0.45, 0.88, z + 0.45);
        inked.add(ball(0.1, 12), C.steel, {
            pos: [x + 0.45, 1.3, z + 0.4],
            scale: [0.85, 1.25, 0.85],
        });
        for (let i = 0; i < 4; i++)
            inked.box(
                0.34,
                0.03,
                0.26,
                PAPER[i],
                x - 0.5 + i * 0.03,
                0.86 + i * 0.03,
                z + 0.5,
                { rot: [0, i * 0.2, 0] },
            );
        glow.cyl(0.06, 0.06, 0.08, C.red, x + 0.95, 0.86, z + 0.5);
        // Two big reels of tape
        for (const side of [-1, 1]) {
            inked.add(new TorusGeometry(0.34, 0.06, 6, 20), INK, {
                pos: [14, 1.3, -8 + side * 0.45],
                rot: [0, Math.PI / 2, 0],
            });
            inked.cyl(0.3, 0.3, 0.05, CREAM, 14, 1.27, -8 + side * 0.45, {
                rot: [0, 0, Math.PI / 2],
            });
        }
        inked.box(0.9, 1.8, 2, '#9a86c8', 13.55, 0, -8);
        // The way the air comes in
        const { vent } = IN;
        inked.box(1.3, 1.1, 0.1, C.steel, vent.x, 0.25, vent.z - 0.1);
        ticks.box(1.08, 0.9, 0.02, INK, vent.x, 0.35, vent.z - 0.04);
        for (let i = 0; i < 4; i++)
            inked.box(
                0.04,
                0.9,
                0.04,
                C.steel,
                vent.x - 0.4 + i * 0.27,
                0.35,
                vent.z,
            );
    }),
    own([13.55, -8], { draw() {}, boxes: [[-0.5, 0.5, -1, 1, 1.8]] }),
    own([IN.desk.x, IN.desk.z + 0.5], {
        draw() {},
        boxes: [[-1.1, 1.1, -0.4, 0.4, 0.9]],
    }),
    own([23.85, -5], {
        draw() {},
        boxes: [[-7.15, 7.15, -0.1, 0.1, 1.6]],
    }),
];
const lobby: readonly Placed[] = [
    own([6, 0.7], {
        draw({ inked, glow }) {
            inked.box(3.2, 0.95, 1, '#b5657c', 0, 0, 0);
            inked.box(3.4, 0.09, 1.15, C.wood, 0, 0.95, 0);
            inked.box(0.5, 0.34, 0.4, CREAM, -1, 1.04, 0);
            glow.cyl(0.05, 0.05, 0.05, C.red, -1, 1.38, 0);
            inked.cyl(0.13, 0.1, 0.16, C.teal, 1, 1.04, 0.1);
        },
        boxes: [[-1.6, 1.6, -0.5, 0.5, 1.05]],
    }),
    own([2.2, 7], {
        draw({ inked }) {
            inked.box(2.4, 0.45, 1, C.teal, 0, 0, 0);
            inked.box(2.4, 0.5, 0.26, C.teal, 0, 0.4, -0.4);
            for (const side of [-1, 1])
                inked.box(0.26, 0.66, 1, C.teal, side * 1.1, 0, 0);
            inked.box(0.5, 0.42, 0.16, C.sun, -0.6, 0.46, -0.16, {
                rot: [-0.25, 0, 0.1],
            });
        },
        boxes: [[-1.2, 1.2, -0.5, 0.5, 0.9]],
    }),
    // Letters for the radio, more than anybody could read
    own([12.4, 3.6], {
        draw({ inked, ticks, random }) {
            inked.box(0.9, 1.25, 1.1, C.red, 0, 0, 0);
            inked.box(1, 0.1, 1.2, C.red, 0, 1.25, 0);
            ticks.box(0.01, 0.1, 0.7, INK, -0.46, 0.9, 0);
            for (let i = 0; i < 16; i++)
                inked.box(
                    0.34,
                    0.02,
                    0.22,
                    PAPER[i % 4],
                    random(-1.3, -0.5),
                    0.01 + (i % 4) * 0.02,
                    random(-0.8, 0.8),
                    { rot: [0, random(0, 3), 0] },
                );
        },
        boxes: [[-0.5, 0.5, -0.6, 0.6, 1.3]],
    }),
    drawn(({ inked, glow, ticks }) => {
        // The tower as a sign of the house, and the curtains that are closed
        inked.cyl(1, 1, 0.1, C.pink, 6.5, 1.4, -4.82, {
            rot: [Math.PI / 2, 0, 0],
            sides: 30,
        });
        for (const side of [-1, 1])
            inked.box(0.07, 1.1, 0.06, CREAM, 6.5 + side * 0.2, 0.95, -4.74, {
                rot: [0, 0, side * 0.3],
            });
        for (const r of [0.24, 0.4])
            inked.add(new TorusGeometry(r, 0.035, 6, 16, Math.PI), CREAM, {
                pos: [6.5, 1.85, -4.74],
            });
        glow.blob(0.08, C.red, 6.5, 2, -4.72);
        for (const x of [2.4, 10.6])
            for (let i = 0; i < 7; i++)
                inked.cyl(
                    0.16,
                    0.2,
                    1.9,
                    i % 2 ? '#a32748' : '#7f1d3c',
                    x - 0.9 + i * 0.3,
                    0.35,
                    -4.75,
                    { sides: 9 },
                );
        // A mat at the door
        ticks.box(1.3, 0.01, 1.7, C.teal, 0.9, 0.006, 3);
    }),
];
const power: readonly Placed[] = [
    own([41, -12.5], {
        draw({ inked, ticks, glow }) {
            inked.box(5.4, 1.9, 0.6, C.steel, 0, 0, 0);
            for (let i = 0; i < 5; i++) {
                inked.box(
                    0.8,
                    1.4,
                    0.04,
                    '#9aa0c0',
                    -2.1 + i * 1.05,
                    0.25,
                    0.32,
                );
                inked.cyl(0.2, 0.2, 0.04, CREAM, -2.1 + i * 1.05, 1.3, 0.36, {
                    rot: [Math.PI / 2, 0, 0],
                });
                ticks.box(0.02, 0.16, 0.01, INK, -2.1 + i * 1.05, 1.34, 0.4);
                ticks.box(0.1, 0.34, 0.06, C.red, -2.1 + i * 1.05, 0.5, 0.36);
            }
            glow.blob(0.07, C.sun, 2.4, 1.75, 0.34);
        },
        boxes: [[-2.7, 2.7, -0.3, 0.3, 1.9]],
    }),
    drawn(({ inked }) => {
        inked.tube(
            [
                [43.7, 1.6, -12.4],
                [46, 1.2, -12.2],
                [47.4, 0.1, -11.2],
                [48.6, 0.1, -9],
            ],
            0.07,
            C.pink,
        );
        inked.tube(
            [
                [38.3, 1.5, -12.4],
                [36, 1, -12.4],
                [33.3, 1, -12.4],
            ],
            0.06,
            C.sun,
        );
    }),
];

const alone = (key: string, ...list: Placed[]): Group => ({ key, list });
const groups: readonly Group[] = [
    {
        key: 'always',
        list: [
            ground(...LOBBY, { color: '#c9a3b4' }),
            ground(...HALL, { color: '#b9a3cf' }),
            ground(...STORE, { color: '#b39a9c' }),
            ground(...STUDIO, { color: '#a77f9f' }),
            ground(...POWER, { color: '#9d94b8' }),
            // Closed curtains all around: it is as dark as at night
            ground(-30, 80, -44, 42, {
                h: -0.03,
                walkable: false,
                color: '#2a2050',
            }),
            tiles(LOBBY, '#a87f98'),
            tiles(HALL, '#9a84b4'),
            tiles(STUDIO, '#8f6a8a', 2.5),
            tiles(POWER, '#837aa0', 2.1),
            scraps(HALL, 46, 3),
            scraps(STORE, 90, 4),
            scraps(LOBBY, 24, 5),
            ...studio,
            ...lobby,
            ...power,
            ...walls.map(([[x0, x1, z0, z1], h, color = WALL]) =>
                x1 - x0 > z1 - z0
                    ? wallX(x0, x1, (z0 + z1) / 2, h, color)
                    : wallZ((x0 + x1) / 2, z0, z1, h, color),
            ),
            // The door you came in by has shut behind you
            wallZ(0, 2, 4, 1.9, '#5d8c94'),
        ],
    },
    ...shelves.map((area, i) => alone(`shelf${i}`, paperShelf(area, i + 1))),
    ...heaps.map((spot, i) => alone(`heap${i}`, heap(spot, i + 20))),
];

const DARK: MoodLight = {
    sky: '#1a1436',
    ambient: '#9a92dc',
    ambientPower: 0.5,
    sun: '#9fb0ff',
    sunPower: 0.2,
    sunAt: [-5, 16, 11],
    lamp: 0.35,
    stars: 0,
    paint: '#8a86c0',
};
const LIGHT: MoodLight = {
    ...DARK,
    sky: '#3c2a56',
    ambient: '#ecd9e6',
    ambientPower: 0.74,
    sun: '#fff0cf',
    sunPower: 0.5,
    lamp: 0.6,
    paint: '#fff6ee',
};
const mix = (a: string, b: string, part: number) =>
    `#${[1, 3, 5]
        .map((i) => {
            const [p, q] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
            return Math.round(p + (q - p) * part)
                .toString(16)
                .padStart(2, '0');
        })
        .join('')}`;
/** Each line that works gives a little light; when all six do, the power is back. */
export const MOODS_INSIDE: readonly MoodLight[] = Array.from(
    { length: 7 },
    (_, n) => {
        const part = n === 6 ? 1 : n * 0.09;
        const power = (key: 'ambientPower' | 'sunPower' | 'lamp') =>
            DARK[key] + (LIGHT[key] - DARK[key]) * part;
        return {
            ...DARK,
            sky: mix(DARK.sky, LIGHT.sky, part),
            ambient: mix(DARK.ambient, LIGHT.ambient, part),
            sun: mix(DARK.sun, LIGHT.sun, part),
            paint: mix(DARK.paint, LIGHT.paint, part),
            ambientPower: power('ambientPower'),
            sunPower: power('sunPower'),
            lamp: power('lamp'),
        };
    },
);

export function station(
    more: Partial<Omit<StreetMap, 'place' | 'groups'>> & {
        add?: readonly Placed[];
    } = {},
): StreetMap {
    const { add = [], ...own } = more;
    const merged = groups.map((group) =>
        group.key === 'always'
            ? { ...group, list: [...group.list, ...add] }
            : group,
    );
    return {
        place: toPlace(
            merged.flatMap(({ list }) => list),
            IN.door,
        ),
        groups: merged,
        rooms: [],
        roofs: [],
        toys: [],
        // The weather wants at least one of each: these are far away.
        puddles: [[-60, -60, 0.5]],
        lamps: [{ x: -60, z: -58 }],
        shines: [],
        sheets: [],
        crates: [],
        middle: -1,
        mood: MOODS_INSIDE[0],
        dry: true,
        time: [14, 0],
        ...own,
    };
}
