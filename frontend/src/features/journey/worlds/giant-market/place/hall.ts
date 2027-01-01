/**
 * The market hall, 50 by 28 metres, with its yard to the south. Every chapter of this world plays
 * here: `hall` builds the map, and a chapter says what it adds or leaves away.
 */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import type { Group, StreetMap, Toy } from '../../../street/chapter';
import { ground, paving } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import {
    baskets,
    bench,
    boat,
    CREAM,
    crate,
    fabrics,
    flags,
    fruitStall,
    gateway,
    giant,
    giantCup,
    heap,
    longWall,
    loaves,
    lowWall,
    mannequin,
    oven,
    palm,
    pantry,
    parapet,
    pillar,
    plantPot,
    rug,
    sideWall,
    slabs,
    tinyThings,
    WOOD,
} from './parts';

export const HALL: Area = [0, 50, -14, 14];
export const YARD: Area = [0, 30, 14, 34];
/** Out of the hall, into the yard. */
export const GATE = { x0: 11, x1: 16, z: 14 };

/* The bakery: Mr. Phuc */
export const BAKERY: Area = [0.3, 15.5, -13.8, -2.4];
export const BAKERY_DOOR = { x0: 6, x1: 10.4, z: -2.4 };
export const OVEN: Spot = { x: 8.2, z: -12.9 };
/** His recipe hangs here. */
export const BOARD: Spot = { x: 3.6, z: -13.6 };
export const PANTRY: Spot = { x: 12.6, z: -13.3 };

/* The fruit stall: Mrs. Nga */
export const STALL: Area = [18.4, 24.4, -6.4, -4];
/* All that is too much to sell */
export const TOWER: Area = [28, 39.6, -9, 0.6];
/* The tailor: Mr. Long */
export const TAILOR: Area = [41, 49.7, -13.8, -5];
export const TAILOR_DOOR = { x0: 43.4, x1: 46.4, z: -5 };

/** A bright late morning by the sea. */
export const DAY: MoodLight = {
    sky: '#a8dfe8',
    ambient: '#cfc4ee',
    ambientPower: 0.72,
    sun: '#fff0cc',
    sunPower: 0.68,
    sunAt: [7, 18, 10],
    lamp: 0,
    stars: 0,
    paint: '#ffffff',
};
/** The same sea when the sun goes down. */
export const SUNSET: MoodLight = {
    sky: '#f9b48c',
    ambient: '#cdb8ea',
    ambientPower: 0.72,
    sun: '#ffd3a0',
    sunPower: 0.66,
    sunAt: [14, 11, 12],
    lamp: 0.6,
    stars: 0,
    paint: '#fff3e6',
};

const FLOOR = '#d8c9e6';
const SAND = '#f5ddb0';
const WATER = '#4fb0cf';
const always: Placed[] = [
    ground(...HALL, { color: FLOOR }),
    slabs(HALL),
    paving(...HALL),
    ground(...YARD, { color: '#efdcc2' }),
    // The beach and the sea
    ground(-30, 80, -30, -14, { color: SAND, walkable: false, h: -0.04 }),
    ground(-30, 0, -14, 60, { color: SAND, walkable: false, h: -0.04 }),
    ground(50, 80, -14, 60, { color: SAND, walkable: false, h: -0.04 }),
    ground(30, 50, 14, 60, { color: SAND, walkable: false, h: -0.04 }),
    ground(0, 30, 34, 60, { color: SAND, walkable: false, h: -0.04 }),
    ground(-60, 110, -70, -22, { color: WATER, walkable: false, h: -0.03 }),
    boat(-4, -24, '#4f8fc4'),
    boat(20, -27, '#d9534f'),
    boat(44, -25, '#f2b63a'),
    palm(-3, -16, 1.1),
    palm(-4, 4),
    palm(53, -3, 1.2),
    palm(54, 9),
    longWall(0, 50, -14, 3.4),
    parapet(0, GATE.x0, 14),
    parapet(GATE.x1, 50, 14),
];
const bakery: Placed[] = [
    ground(0.3, 15.5, -13.8, -2.4, { color: '#f3dcc0', h: 0.02 }),
    slabs(BAKERY, ['#fbead2', '#ecccab'], 0.022),
    lowWall(0.2, BAKERY_DOOR.x0, -2.6, -2.3, '#e9a87c'),
    lowWall(BAKERY_DOOR.x1, 15.6, -2.6, -2.3, '#e9a87c'),
    oven(OVEN.x, OVEN.z),
    pantry(PANTRY.x, PANTRY.z, 5),
    bench([0.5, 1.5, -11, -8], '#e0b070'),
    loaves(0.85, 0.83, -10.5, 1),
    loaves(0.85, 0.83, -9.9, 1),
    bench([0.5, 1.5, -5.4, -3], '#e0b070'),
    loaves(0.8, 0.83, -4.9, 2),
    loaves(0.8, 0.83, -4, 2),
    plantPot(14.6, -1.6),
];
const tailor: Placed[] = [
    ground(41, 49.7, -13.8, -5, { color: '#dcc3dc', h: 0.02 }),
    slabs(TAILOR, ['#ead9ec', '#cdb0d2'], 0.022),
    lowWall(41, TAILOR_DOOR.x0, -5.2, -4.9, '#a982cf'),
    lowWall(TAILOR_DOOR.x1, 49.7, -5.2, -4.9, '#a982cf'),
    fabrics(41.6, -13.3, 9),
    bench([47.2, 49.3, -9.6, -8.2], WOOD),
    mannequin(42.1, -8, '#e0559a'),
    mannequin(42.3, -6.2, '#5fb3b3', 0.8),
];
const stall: Placed[] = [
    fruitStall(
        STALL,
        '#e0559a',
        [
            ['orange', 0.42, 9],
            ['melon', 0.95, 1],
            ['apple', 0.4, 9],
            ['carrot', 0.75, 3],
        ],
        'TRÁI CÂY CÔ NGA',
    ),
    baskets(18.9, -3.1, ['apple', 'orange']),
    baskets(23, -3.1, ['egg', 'apple']),
];
const middle: Placed[] = [
    rug(8.2, -0.9, 3.6, 1.7, '#f0822e'),
    rug(21.4, -1.9, 5, 1.4, '#e0559a'),
    rug(44.9, -3.7, 2.6, 1.6, '#8f67b8'),
    fruitStall([0.9, 3.9, 1.6, 3.4], '#5fb3b3', [
        ['melon', 0.6, 3],
        ['banana', 0.7, 6],
    ]),
    fruitStall([42.6, 47.2, 3.2, 5], '#f2b63a', [
        ['egg', 0.4, 6],
        ['orange', 0.4, 9],
        ['apple', 0.4, 9],
    ]),
    fruitStall([22.4, 26.4, 11, 12.6], '#5fa04e', [
        ['carrot', 0.7, 3],
        ['apple', 0.36, 9],
    ]),
    crate(28.9, 4.4, 0.7, 0.6, '#a982cf'),
    giant('egg', 24, 4.6, 1.5),
    giant('apple', 19.4, 9.4, 2.9, 0.6),
    giant('melon', 30.6, 8.6, 2.1, 0.4),
    giant('orange', 3.6, 7.4, 1.5),
    tinyThings(21.4, 4.4),
    tinyThings(33.6, 5),
    giantCup(38.6, 9),
    crate(5.8, 9.6),
    crate(6.7, 9.9, 0.7, 0.55, '#5f9f6a'),
    crate(36.2, 4.6),
    baskets(8.6, 10.6, ['banana', 'orange']),
    plantPot(1, 12.8, 1.3),
    plantPot(48.8, 12.8, 1.3),
    plantPot(10.3, 12.9, 1.2),
    plantPot(16.7, 12.9, 1.2),
];

/** Low, so you see the sea over them. */
const yardWalls: Placed[] = [
    parapet(0, 30, 34),
    lowWall(-0.2, 0.1, 14, 34, CREAM),
    lowWall(29.9, 30.2, 14, 34, CREAM),
];

const PILLARS: readonly (readonly [number, number])[] = [
    [0.5, 5],
    [10.6, 14],
    [16.4, 14],
    [25, 14],
    [33.4, 14],
    [41.6, 14],
    [49.5, 5],
    [16.7, -2.6],
    [26.4, -2],
    [26.4, -12],
    [16.7, -12],
];

export type Shop = 'bakery' | 'stall' | 'tower' | 'tailor' | 'middle';
/** Where somebody sells something in the yard of a later chapter. */
export type HallOptions = {
    start: Spot & { face: number };
    without?: readonly Shop[];
    add?: readonly Group[];
    /** What never sinks out of the way. */
    always?: readonly Placed[];
    toys?: readonly Toy[];
    crates?: readonly Box[];
    mood?: MoodLight;
    /** What the camera should have sharp shadows around. */
    middle?: number;
    intro?: StreetMap['intro'];
    /** The gate to the yard is open. */
    yard?: boolean;
};

export function hall({
    start,
    without = [],
    add = [],
    always: more = [],
    toys = [],
    crates = [],
    mood = DAY,
    middle: z = 0,
    intro,
    yard = false,
}: HallOptions): StreetMap {
    const has = (shop: Shop) => !without.includes(shop);
    const groups: Group[] = [
        {
            key: 'always',
            list: [
                ...always,
                ...(has('bakery') ? bakery : []),
                ...(has('tailor') ? tailor : []),
                ...(has('middle') ? middle : []),
                ...more,
                ...(yard ? yardWalls : [parapet(GATE.x0, GATE.x1, 14)]),
            ],
        },
        { key: 'west', list: [sideWall(0, -14, 14, 3)] },
        { key: 'east', list: [sideWall(50, -14, 14, 3)] },
        ...PILLARS.map(([x, pz], i) => ({
            key: `pillar${i}`,
            list: [pillar(x, pz)],
        })),
        ...(has('bakery')
            ? [
                  {
                      key: 'bakeryEast',
                      list: [sideWall(15.6, -13.8, -2.4, 2, '#e9a87c')],
                  },
                  {
                      key: 'bakeryDoor',
                      list: [
                          gateway(
                              BAKERY_DOOR.x0,
                              BAKERY_DOOR.x1,
                              BAKERY_DOOR.z,
                              'TIỆM BÁNH BÁC PHÚC',
                              '#f0822e',
                          ),
                      ],
                  },
              ]
            : []),
        ...(has('tailor')
            ? [
                  {
                      key: 'tailorWest',
                      list: [sideWall(40.9, -13.8, -5, 2, '#a982cf')],
                  },
                  {
                      key: 'tailorDoor',
                      list: [
                          gateway(
                              TAILOR_DOOR.x0,
                              TAILOR_DOOR.x1,
                              TAILOR_DOOR.z,
                              'TIỆM MAY',
                              '#8f67b8',
                          ),
                      ],
                  },
              ]
            : []),
        ...(has('stall') ? [{ key: 'stall', list: stall }] : []),
        ...(has('tower') ? [{ key: 'tower', list: [heap(TOWER)] }] : []),
        {
            key: 'flags',
            list: [flags(0.5, 16.4, 13.9), flags(16.4, 33.4, 13.9)],
            flat: true,
        },
        ...add,
    ];
    return {
        place: toPlace(
            groups.flatMap(({ list }) => list),
            { ...start, yaw: 0 },
        ),
        groups,
        rooms: [],
        roofs: [],
        toys,
        puddles: [[20, -60, 0.5]],
        sheets: [],
        crates,
        // The street cannot draw a map without any of these, so one lies under the sea.
        lamps: [{ x: 20, z: -60 }],
        shines: [{ x: 20, z: -60, w: 1, color: '#ffffff' }],
        middle: z,
        intro,
        mood,
        dry: true,
    };
}
