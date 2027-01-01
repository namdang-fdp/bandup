/**
 * The floor of the market as somebody sees it who is as small as a finger, far to the east of the
 * hall: a gap between two tiles, a table, three turnings, and the door of the tailor. Then his
 * table, and his shop in the hall.
 */
import type { Placed } from '@/features/town/kit';
import type { Group } from '../../../street/chapter';
import { drawn, ground, own, solid } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import {
    big,
    books,
    button,
    coin,
    nest,
    plain,
    spool,
    sticks,
    trunk,
} from '../place/big';
import { hall } from '../place/hall';
import {
    baskets,
    DARK_WOOD,
    drawCrate,
    giant,
    slabs,
    WOOD,
} from '../place/parts';

/** Where the tiny world begins. */
const O = 130;
const at = (x: number, z: number): Spot => ({ x: O + x, z });
const area = (x0: number, x1: number, z0: number, z1: number): Area => [
    O + x0,
    O + x1,
    z0,
    z1,
];
/** How wide the way is. */
const [NORTH, SOUTH] = [-7, 7];

/** Between two tiles, and how far the spoon reaches over it. */
export const GAP = { x0: O + 11, x1: O + 14, deep: -1.3 };
export const SPOON = { x: O + 8.9, z: 1.5, short: 4.3, long: 6.1, wide: 1.2 };
export const MUSHROOM = { ...at(20, -1.5), r: 1.15, low: 1.5 };
export const TABLE = { area: area(22.4, 36, -6, 1), high: 4.4 };
export const PLATFORM = { area: area(84, 94.4, NORTH, SOUTH), high: 2.4 };
/** From where to where each goes up, and how wide it is. */
export const STAIRS = {
    blue: { x0: O + 80, x1: O + 84, z0: -5, z1: -3, steps: 5 },
    red: { x0: O + 74, x1: O + 84, z0: 3, z1: 5, steps: 12 },
} as const;
export const POTS = {
    pot25: { ...at(63, -4.6), price: 25 },
    pot40: { ...at(63, 0), price: 40 },
    pot15: { ...at(63, 4.6), price: 15 },
} as const;
export type Pot = keyof typeof POTS;

/** Through the boxes: the one in the middle is hers to get stuck in. */
const PATHS = {
    wide: [-6, -2.6],
    narrow: [-0.9, 0],
    wider: [2.4, 4.7],
} as const;
/** You have taken a way when you are here. */
export const WAYS: Record<string, Area> = {
    wide: area(47.6, 51, ...PATHS.wide),
    wider: area(47.6, 51, ...PATHS.wider),
    narrow: area(50.6, 53, -2.5, 1.5),
    red: [STAIRS.red.x0 + 3, STAIRS.red.x1, STAIRS.red.z0, STAIRS.red.z1],
    blue: [STAIRS.blue.x1 - 0.8, STAIRS.blue.x1 + 2, -5.2, -2.8],
};
export const AT = {
    start: at(1.5, 2.4),
    /** The hen on the far side, when it all begins. */
    hen: at(7.4, -5.2),
    spoon: at(9.6, 2.2),
    bridge: at(15.6, 1.5),
    mushroom: at(18.3, -0.9),
    tableWest: at(23.6, -1.7),
    tableEast: at(34.9, -2.4),
    slide: at(39.4, -2.4),
    nests: { path: at(41, 2.6), teapot: at(55, 2.6), stairs: at(72.4, -0.8) },
    behindPot: at(66.6, 4.6),
    corner: at(90.4, 0.4),
    egg: at(92.3, -1.6),
    door: at(88.6, -5.9),
    /** On the tailor's table. */
    desk: at(126, 1),
    deskNa: at(127.4, 1.3),
    deskLong: { ...at(126.4, -7.4), y: -6.3 },
    /** Under a roof that is far too low. */
    attic: at(152.4, 0.3),
    atticNa: at(153.7, 0.5),
    /* In the hall, as tall as before */
    shop: { x: 44.6, z: -7.6 },
    shopNa: { x: 45.9, z: -7.2 },
    shopLong: { x: 46, z: -9.3 },
    shopHen: { x: 47.4, z: -6.5 },
} as const;
export const ATTIC_ROOF = 1.42;
export const EGG = 1.5;

/** How high you stand. The table and the mushroom are as high as the wand has made them. */
export const heightAt =
    (now: () => { table: number; mushroom: number }) =>
    (x: number, z: number): number => {
        const spot = { x, z };
        if (x < O - 20) return x > 41 && x < 49.7 && z < -5 ? 0.02 : 0;
        const on = ([x0, x1, z0, z1]: Area) =>
            x >= x0 && x <= x1 && z >= z0 && z <= z1;
        if (on(TABLE.area)) return now().table;
        if (Math.hypot(x - MUSHROOM.x, z - MUSHROOM.z) < MUSHROOM.r)
            return now().mushroom;
        if (on(PLATFORM.area)) return PLATFORM.high;
        for (const { x0, x1, z0, z1, steps } of Object.values(STAIRS))
            if (on([x0, x1, z0, z1])) {
                const step = Math.floor(((spot.x - x0) / (x1 - x0)) * steps);
                return (
                    ((Math.min(step, steps - 1) + 1) / steps) * PLATFORM.high
                );
            }
        // On the spoon
        if (on([GAP.x0 - 0.6, GAP.x1 + 0.6, SPOON.z - 0.7, SPOON.z + 0.7]))
            return 0.16;
        return 0;
    };

/* The floor */

const TILE = '#d8c9e6';
const floor: Placed[] = [
    ground(...area(-30, 11, -40, 40), { color: TILE }),
    // Not under the table of the tailor: he stands there
    ground(...area(14, 106, -40, 40), { color: TILE }),
    ground(...area(144, 166, -20, 20), { color: TILE }),
    ground(...area(11, 14, -40, 40), { color: '#8b78a6', h: GAP.deep - 0.2 }),
    slabs(area(-4, 11, -14, 12), ['#e6daf0', '#cbb8e0']),
    slabs(area(14, 100, -14, 12), ['#e6daf0', '#cbb8e0']),
    // Down in the gap: sand, and what people have lost
    drawn(
        ({ inked, random }) => {
            const { x0, x1, deep } = GAP;
            plain(
                inked,
                x1 - x0 + 0.1,
                0.1,
                80,
                '#8b78a6',
                (x0 + x1) / 2,
                deep - 0.1,
                0,
            );
            for (const [x, turn] of [
                [x0 - 0.04, 1],
                [x1 + 0.04, -1],
            ])
                plain(
                    inked,
                    0.1,
                    -deep - 0.02,
                    80,
                    turn > 0 ? '#a593bd' : '#b9a8cf',
                    x,
                    deep,
                    0,
                );
            for (let z = -12; z < 12; z += 1.1)
                inked.blob(
                    random(0.2, 0.42),
                    '#a08db8',
                    x0 + random(0.5, 2.5),
                    deep + 0.05,
                    z,
                );
            coin(inked, x0 + 1.5, 4.6, 0.7, deep + 0.05);
            button(inked, x0 + 1.4, -2.2, 0.55, '#e0559a', deep + 0.05);
        },
        [0, 0],
        5,
    ),
];

/* What stands along the way */

const along: Placed[] = [
    // The west end
    books(area(-3.6, -2, NORTH, SOUTH), 2.3, 2),
    sticks(O - 2, GAP.x0, SOUTH),
    // Nobody walks along the gap either.
    solid(GAP.x0 - 0.2, GAP.x1 + 0.2, SOUTH, SOUTH + 0.3, 1),
    sticks(GAP.x1, O + 36, SOUTH),
    sticks(O + 36, O + 84, SOUTH),
    // The north side: a stall, a pillar, the foot of a basket
    solid(...area(-2, 95, NORTH - 0.3, NORTH), 1),
    sticks(O - 2, GAP.x0, NORTH - 0.3),
    sticks(GAP.x1, O + 22, NORTH - 0.3),
    sticks(O + 36, O + 84, NORTH - 0.3),
    big(baskets(0, 0, ['apple', 'orange']), 7, [O + 3, -13.5]),
    trunk(O + 17.5, -11.5, 1.5, 14, '#f4dcc4'),
    trunk(O + 44, -12.5, 1.5, 14, '#f4dcc4'),
    trunk(O + 72, -12, 1.5, 14, '#f4dcc4'),
    giant('apple', O + 27, -12.6, 6.5, 0.4),
    giant('orange', O + 54, -12.4, 5.4),
    giant('egg', O + 61, -11.6, 3.6),
    big(baskets(0, 0, ['banana', 'egg']), 7, [O + 82, -14.5]),
    drawn(({ inked }) => {
        button(inked, O + 4.6, -3.6, 0.8, '#5c8fc0');
        coin(inked, O + 7.4, 5, 0.8);
        button(inked, O + 16.6, 5, 0.7, '#f2a33a');
        coin(inked, O + 44.4, 5.6, 0.7);
        coin(inked, O + 57.6, -5.4, 0.85);
        button(inked, O + 77.4, -6, 0.7, '#a982cf');
    }),
    big(
        own([0, 0], {
            draw: ({ inked }) => spool(inked, 0, 0, 1, '#d9434e'),
            circles: [[0, 0, 0.36]],
        }),
        1.9,
        [O + 3.4, 5.4],
    ),
    // Far away: the wall of the hall
    drawn(({ inked }) => {
        for (let i = 0; i < 8; i++)
            plain(
                inked,
                24,
                26,
                1,
                i % 2 ? '#f6dfc4' : '#f9e6cf',
                O - 14 + i * 24,
                0,
                -38,
            );
        plain(inked, 200, 3, 1.4, '#d9a57c', O + 70, 0, -37.8);
    }),
];

/* The table, seen from under it: you cannot go round */
const underTable: Placed[] = [
    books(area(24, 29, 1.4, SOUTH), 1.5, 3),
    books(area(29.3, 35.6, 1.6, SOUTH), 2.2, 5),
    solid(...area(22.4, 36, 1, SOUTH), 1),
    solid(...area(22.4, 36, NORTH, -6), 1),
    own([O + 29.2, -2.5], {
        draw({ inked }) {
            // Low enough for a table that the wand has lowered
            let x = -6.5;
            for (const [w, h, color] of [
                [3.1, 1.1, '#c98d55'],
                [2.6, 0.95, '#5f9f6a'],
                [3.4, 1.15, '#d8b078'],
                [3.2, 1, '#a98fb8'],
            ] as const) {
                drawCrate(inked, x + w / 2, 0, 0.6, w - 0.1, h, 3, color);
                x += w + 0.1;
            }
        },
    }),
    // Thin: Bu stands on the same spot, high over it.
    solid(...area(22.3, 22.4, -6, 1), 0.1),
    solid(...area(36, 36.1, -6, 1), 0.1),
    solid(...area(22.3, 36.1, -6.1, -6), 0.1),
    solid(...area(22.3, 36.1, 1, 1.1), 0.1),
];

/* The turnings */

/** Low, or they would hide who is between them. */
const BOXES_H = 0.95;
const block = (z0: number, z1: number, seed: number) =>
    books(area(46, 51.4, z0, z1), BOXES_H, seed);
const turnings: Placed[] = [
    nest(AT.nests.path.x, AT.nests.path.z),
    nest(AT.nests.teapot.x, AT.nests.teapot.z),
    nest(AT.nests.stairs.x, AT.nests.stairs.z),
    block(NORTH, PATHS.wide[0], 1),
    block(PATHS.wide[1], PATHS.narrow[0], 2),
    block(PATHS.narrow[1], PATHS.wider[0], 4),
    block(PATHS.wider[1], SOUTH, 0),
    // Two of them lead nowhere.
    books(area(51.45, 52.2, NORTH, PATHS.narrow[0]), BOXES_H + 0.4, 5),
    books(area(51.45, 52.2, PATHS.narrow[1], SOUTH), BOXES_H + 0.4, 3),
    // Between the teapots
    ...(
        [
            [NORTH, -6.2],
            [-3, -1.6],
            [1.6, 3],
            [6.2, SOUTH],
        ] as const
    ).map(([z0, z1], i) => books(area(62.2, 63.8, z0, z1), 1.5, i + 1)),
    ...Object.values(POTS).map(({ x, z }) =>
        solid(x - 1.5, x + 1.5, z - 1.5, z + 1.5, 1.8),
    ),
    // What they cost, on a card in front of each
    ...Object.values(POTS).map(({ x, z, price }) =>
        own([x - 1.75, z + 1.35], {
            draw({ inked, sign }) {
                inked.cyl(0.05, 0.05, 1.1, DARK_WOOD, 0, 0, -0.06);
                plain(inked, 1.7, 0.72, 0.08, '#fffaf7', 0, 0.75, -0.06);
                sign(`${price} coins`, 1.62, 0.64, 0, 1.11, 0.01, {
                    background: '#fffaf7',
                    color: '#351d2d',
                });
            },
            boxes: [[-0.2, 0.2, -0.15, 0.1, 1.2]],
        }),
    ),
];
const stair = (name: keyof typeof STAIRS, color: string, edge: string) => {
    const { x0, x1, z0, z1, steps } = STAIRS[name];
    return [
        drawn(({ inked }) => {
            const deep = (x1 - x0) / steps;
            for (let i = 0; i < steps; i++) {
                const h = ((i + 1) / steps) * PLATFORM.high;
                const x = x0 + (i + 0.5) * deep;
                plain(
                    inked,
                    deep,
                    h - 0.08,
                    z1 - z0,
                    color,
                    x,
                    0,
                    (z0 + z1) / 2,
                );
                plain(
                    inked,
                    deep + 0.06,
                    0.08,
                    z1 - z0 + 0.1,
                    edge,
                    x,
                    h - 0.08,
                    (z0 + z1) / 2,
                );
            }
        }),
        solid(x0 + 0.6, x1, z0 - 0.1, z0, 1),
        solid(x0 + 0.6, x1, z1, z1 + 0.1, 1),
    ];
};
const end: Placed[] = [
    ...stair('blue', '#4f8fd0', '#bfe0f8'),
    ...stair('red', '#dd4b48', '#ffd0c8'),
    own([O + 89.2, 0], {
        draw({ inked }) {
            plain(inked, 10.4, PLATFORM.high - 0.3, 14, '#9b6a45', 0, 0, 0);
            plain(inked, 10.5, 0.3, 14.1, WOOD, 0, PLATFORM.high - 0.3, 0);
            for (let x = -4.2; x < 5; x += 1.7)
                plain(
                    inked,
                    0.05,
                    0.02,
                    14,
                    DARK_WOOD,
                    x,
                    PLATFORM.high - 0.01,
                    0,
                );
        },
    }),
    // Its front, with a way in at each stairs
    solid(...area(84, 84.1, NORTH, -5), 1),
    solid(...area(84, 84.1, -3, 3), 1),
    solid(...area(84, 84.1, 5, SOUTH), 1),
    solid(...area(94.3, 94.5, NORTH, SOUTH), 1),
    solid(...area(84, 94.5, SOUTH - 0.1, SOUTH + 0.1), 1),
    solid(...area(84, 94.5, NORTH - 0.1, NORTH + 0.2), 1),
    // The door of the tailor: only its foot, and the light under it
    own([O + 89.2, NORTH - 0.5], {
        draw(world) {
            const { inked, glow } = world;
            plain(inked, 9, 16, 0.7, '#8f67b8', 0, PLATFORM.high + 1.5, 0);
            for (const side of [-1, 1])
                plain(inked, 1, 18, 1.2, '#f6dfc4', side * 5, 0, 0);
            plain(
                inked,
                7.4,
                3.4,
                0.2,
                '#a982cf',
                0,
                PLATFORM.high + 2.4,
                0.35,
            );
            plain(glow, 9, 1.5, 0.1, '#ffe9a8', 0, PLATFORM.high, -0.3);
            world.sign('TIỆM MAY', 6, 1.5, 0, PLATFORM.high + 4.2, 0.5, {
                background: '#fffaf7',
                color: '#351d2d',
            });
        },
    }),
    solid(...area(91.7, 92.9, -2.2, -1), 1.6),
];

/* The table of the tailor, and a room that is too low */
const sets: Placed[] = [
    own([O + 126, 0], {
        draw({ inked }) {
            plain(inked, 22, 0.5, 8.6, '#c98d55', 0, -0.52, 0);
            // Its front: nobody sees his feet.
            plain(inked, 21.6, 9, 0.2, '#a8683f', 0, -9.5, 4);
            button(inked, -3.4, 1.4, 0.85, '#e0559a');
            button(inked, -4.2, -0.9, 0.8, '#5fb3b3');
            button(inked, 3.4, 2.2, 0.85, '#f2b63a', 0);
            button(inked, 4.1, 0.3, 0.8, '#5c8fc0');
            spool(inked, -6.2, -1, 2.6, '#8f67b8');
            spool(inked, 6.6, -1.2, 2.3, '#3a9a8c');
            plain(inked, 9, 0.04, 2.2, '#fbd452', 1, 0, -2.6);
            for (let x = -3.2; x < 5.4; x += 0.55)
                plain(inked, 0.05, 0.02, 0.9, '#351d2d', x, 0.04, -1.95);
        },
    }),
    drawn(({ inked }) => {
        plain(inked, 60, 40, 1, '#d9c0e2', O + 126, -12, -16);
        for (let i = 0; i < 9; i++)
            plain(
                inked,
                2.6,
                16,
                1.2,
                ['#e0559a', '#f2b63a', '#5fb3b3', '#8f67b8', '#d96a5a'][i % 5],
                O + 112 + i * 3.5,
                -6,
                -14.6,
            );
    }),
    solid(...area(121, 131, -3, -2.8), 1),
    solid(...area(121, 131, 3.6, 3.8), 1),
    solid(...area(121, 121.2, -3, 3.8), 1),
    solid(...area(130.8, 131, -3, 3.8), 1),
    drawn(({ inked }) => {
        const [x, top] = [O + 153, ATTIC_ROOF];
        plain(inked, 7, 0.1, 4.4, '#e7c9a0', x, 0.02, 0);
        plain(inked, 7, top, 0.2, '#f6dfc4', x, 0, -2);
        plain(inked, 0.6, 0.75, 0.1, '#7a5bb5', x - 1.9, 0.1, -1.86);
        plain(inked, 0.5, 0.35, 0.08, '#8ed0e8', x + 2, 0.7, -1.86);
        plain(inked, 0.35, 0.3, 0.3, '#c98d55', x + 2.5, 0.1, -1.4);
    }),
    solid(...area(150, 156, -1.9, -1.7), 1),
    solid(...area(150, 156, 1.8, 2), 1),
    solid(...area(150, 150.2, -1.9, 2), 1),
    solid(...area(155.8, 156, -1.9, 2), 1),
];

const group = (key: string, list: readonly Placed[], flat = true): Group => ({
    key,
    list: [...list],
    flat,
});
export const map = hall({
    start: { ...AT.start, face: 0.6 },
    // The solid edges of the sets would make them sink in front of the camera.
    always: sets,
    without: ['bakery', 'stall', 'middle', 'tower'],
    add: [
        group('tiny', floor),
        group('along', along),
        group('underTable', underTable),
        group('turnings', turnings),
        group('end', end),
    ],
});
