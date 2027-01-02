/*
 * The town under the hill, in metres: one for chapter 1 (noon) and chapter 3 (the next morning). It
 * runs along x, and the camera looks north (-z) from above, so what is high stands in the north.
 * From west to east: Thu's house, the café, the street to the market, the bookshop, a small street,
 * the bakery, the school, and the road up the hill. Behind the shops: the market, a back lane, and
 * the yard of the bakery with its back door.
 */
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap } from '../../../street/chapter';
import {
    awning,
    bin,
    bushes,
    drawn,
    ground,
    home,
    lantern,
    paving,
    rail,
    wallX,
    wallZ,
} from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import {
    barrier,
    bed,
    BREAD,
    busStop,
    clockTower,
    CREAM,
    crossing,
    gateArch,
    gatePost,
    hill,
    INK,
    marketStall,
    speaker,
    type Emblem,
} from './pieces';

/** The fronts of the houses in the north of the square. */
export const NORTH = -8;
const WEST = -2;
const EAST = 53;
const SOUTH = 9.8;
export const MARKET: Area = [4, 20.6, -21, -13];
const LANE: Area = [20.6, 52, -21, -18];
export const YARD: Area = [21, 33, -17.9, -12];

export type ShopId = 'cafe' | 'books' | 'bakery';
/** The shops, and where their signs hang. */
export const shops: Record<
    ShopId,
    { x0: number; x1: number; emblem: Emblem; color: string; vi: string }
> = {
    cafe: { x0: 5, x1: 11, emblem: 'cup', color: C.teal, vi: 'QUÁN CÀ PHÊ' },
    books: {
        x0: 15.8,
        x1: 20.4,
        emblem: 'book',
        color: C.pink,
        vi: 'HIỆU SÁCH',
    },
    bakery: {
        x0: 23,
        x1: 30,
        emblem: 'loaf',
        color: C.red,
        vi: 'TIỆM BÁNH CHÚ BA',
    },
};
export const signOf = (id: ShopId) => ({
    x: (shops[id].x0 + shops[id].x1) / 2,
    y: 4,
    z: NORTH + 0.75,
});

/** Where things stand, for the chapters. */
export const AT = {
    clock: { x: 21.5, z: 0.6 },
    speaker: { x: 14.5, z: -2 },
    bus: { x: 37, z: 4.6 },
    /** The dial at the bus stop. */
    board: { x: 39.6, z: 4.7 },
    school: { x: 41, z: NORTH },
    bakeryDoor: { x: 24.3, z: NORTH },
    /** Behind the bakery. */
    backDoor: { x: 26.5, z: -12 },
    thuDoor: { x: 0.5, z: NORTH },
    coffeeStall: { x: 9, z: -18.6 },
    hillRoad: { x: 51.5, z: 3 },
} satisfies Record<string, Spot>;

const shopFront = (id: ShopId): Placed => {
    const { x0, x1, color, vi } = shops[id];
    const w = x1 - x0;
    return drawn(
        ({ inked, glow, sign, random }) => {
            glow.box(w * 0.56, 1.3, 0.05, C.glassLit, w * 0.14, 0.72, 0.05);
            inked.box(w * 0.6, 0.72, 0.16, color, w * 0.14, 0, 0.06);
            inked.box(w * 0.6, 0.07, 0.34, C.wood, w * 0.14, 0.72, 0.16);
            inked.box(0.95, 2.1, 0.08, color, -w * 0.3, 0, 0.05);
            glow.box(0.6, 0.9, 0.04, C.glassLit, -w * 0.3, 0.95, 0.1);
            for (let i = 0; i < 7; i++) {
                const x = w * 0.14 + (i - 3) * w * 0.075;
                if (id === 'bakery')
                    inked.cyl(0.09, 0.09, 0.34, BREAD, x, 0.76, 0.16, {
                        rot: [0.9, 0, random(-0.2, 0.2)],
                        sides: 8,
                    });
                if (id === 'cafe')
                    inked.cyl(
                        0.07,
                        0.055,
                        0.16,
                        [C.pink, C.sun, CREAM][i % 3],
                        x,
                        0.79,
                        0.16,
                    );
                if (id === 'books')
                    inked.box(
                        0.1,
                        random(0.28, 0.4),
                        0.2,
                        [C.teal, C.sun, C.red, CREAM][i % 4],
                        x,
                        0.79,
                        0.16,
                    );
            }
            inked.box(w * 0.86, 0.5, 0.1, color, 0, 2.62, 0.08);
            sign(vi, w * 0.8, 0.4, 0, 2.87, 0.15, {
                background: color,
                color: CREAM,
            });
            // The arm the sign hangs on
            inked.box(0.07, 0.07, 0.9, INK, 0, 4.55, 0.4);
        },
        [(x0 + x1) / 2, NORTH],
        Math.round(x0),
    );
};

/** One group for each house: a low one in front of you must not take the whole row with it. */
const alone = (name: string, ...list: Placed[]): Group => ({ key: name, list });

const always: readonly Placed[] = [
    ground(WEST, EAST, NORTH, 6, { color: '#c9b3cf' }),
    ground(WEST, EAST, 6, SOUTH),
    ground(12, 15.8, -13, NORTH),
    ground(20.6, 22.8, -18, NORTH),
    ground(...MARKET, { color: '#c9b3cf' }),
    ground(...LANE),
    ground(...YARD, { color: '#c9b3cf' }),
    ground(49.4, 52, -18, NORTH),
    // The hill road begins
    ground(EAST, 58, 1, 6),
    paving(WEST, EAST, NORTH + 1, 5.9),
    paving(...MARKET),
    paving(...LANE),
    crossing(30, 6, SOUTH),
    crossing(8, 6, SOUTH),
    drawn(({ ticks }) => {
        ticks.box(EAST - WEST, 0.005, 0.1, CREAM, 25.5, 0.005, 6);
        for (let x = WEST + 1; x < EAST; x += 3)
            ticks.box(1.3, 0.005, 0.1, CREAM, x, 0.005, 7.9);
    }),
    rail(WEST, EAST, SOUTH + 0.1),
    // All around it is green
    ground(-26, WEST - 0.2, -34, 24, { walkable: false, color: '#7fa886' }),
    ground(EAST + 0.2, 84, 6.2, 24, { walkable: false, color: '#7fa886' }),
    ground(58.2, 84, -34, 6, { walkable: false, color: '#7fa886' }),
    ground(EAST + 0.2, 58, -34, 0.8, { walkable: false, color: '#7fa886' }),
    ground(WEST, EAST, SOUTH + 0.3, 24, { walkable: false, color: '#7fa886' }),
    ground(WEST, EAST, -34, -21.2, { walkable: false, color: '#7fa886' }),
    // Behind the houses, where nobody goes
    ground(WEST, 58, -21.2, 1, {
        h: -0.03,
        walkable: false,
        color: '#7fa886',
    }),
    hill(64, -40),
    ...(
        [
            [-5.5, -4],
            [-7, 3],
            [-5, 8],
            [3, 14],
            [12, 15.5],
            [26, 14.5],
            [39, 15],
            [49, 14],
            [57, -5],
            [60, 9],
            [1, -25],
            [14, -25.5],
            [28, -25],
            [40, -25.5],
            [50, -25],
        ] as const
    ).map(([x, z], i): Placed => ({
        piece: 'tree',
        at: [x, z],
        seed: i + 1,
        options: { r: 0.2 },
    })),
    speaker(AT.speaker.x, AT.speaker.z),
    clockTower(AT.clock.x, AT.clock.z),
    busStop(AT.bus.x, AT.bus.z),
    bed(5, 1, 1.15, 2),
    bed(31, 0.6, 1.15, 3),
    bed(46, 1, 1.15, 4),
    ...(
        [
            [8, 0],
            [28, 0],
            [43, 1],
            [49, 4],
        ] as const
    ).map(([x, z]): Placed => ({ piece: 'bench', at: [x, z] })),
    lantern(4.6, 5, { pole: true }),
    lantern(27.5, 4.8, { pole: true }),
    lantern(44.5, 4.8, { pole: true }),
    bin(33.5, 4.9),
    bin(3.4, -7.4),
    bushes(11.2, 11.9, -7.6),
    // The yard of the school
    ground(34.2, 48, -17.8, -8.2, { walkable: false, color: '#d8c6a4' }),
];

const houses: readonly Group[] = [
    alone(
        'thu',
        home(-2, 3.6, NORTH, { floors: 1, wall: C.butter, front: 'doors' }, 5),
    ),
    alone(
        'cafe',
        home(
            5,
            11.6,
            NORTH,
            { floors: 1, wall: C.sage, front: 'grille', balcony: false },
            9,
        ),
        shopFront('cafe'),
        awning(6.2, 10.4, NORTH, C.teal),
    ),
    alone(
        'books',
        home(
            15.8,
            20.4,
            NORTH,
            { floors: 2, wall: C.rose, front: 'grille', balcony: false },
            3,
        ),
        shopFront('books'),
        awning(16.2, 20, NORTH, C.pink),
    ),
    alone(
        'bakery',
        home(
            23,
            30,
            NORTH,
            { floors: 1, wall: C.butter, front: 'grille', balcony: false },
            8,
        ),
        shopFront('bakery'),
        awning(24.2, 29.2, NORTH, C.red),
    ),
    alone(
        'next',
        home(30, 33.9, NORTH, { floors: 2, wall: C.sky, front: 'window' }, 12),
    ),
    alone(
        'gap',
        wallX(3.6, 5, NORTH, 1.6),
        wallX(11.4, 12.2, NORTH, 1.6),
        wallZ(12, -13, NORTH, 1.6),
        wallZ(15.8, -13, NORTH, 1.6),
        wallZ(20.5, -13, NORTH, 1.6),
        wallX(3.9, 12, -13, 1.6),
        wallX(15.8, 20.5, -13, 1.6),
    ),
    alone(
        'yard',
        wallZ(22.9, -12.2, NORTH, 1.8),
        wallX(22.9, 33, -11.9, 1.8),
        wallZ(33, -18, -11.9, 1.8),
        wallX(22.9, 33, -18, 1.1),
    ),
    alone(
        'school',
        wallX(34, 39.6, NORTH, 1.3, C.butter),
        wallX(42.4, 49.4, NORTH, 1.3, C.butter),
        gatePost(39.4, NORTH),
        gatePost(42.6, NORTH),
        gateArch(41, NORTH, 3.4),
    ),
    alone(
        'schoolhouse',
        home(
            34.6,
            47.8,
            -12.4,
            { floors: 1, wall: C.clay, front: 'window', d: 4 },
            4,
        ),
    ),
    alone(
        'path',
        wallZ(49.3, -18, NORTH, 1.3),
        wallZ(52.1, -21, NORTH, 1.3),
        wallX(33, 49.3, -18, 1.3),
    ),
    alone(
        'west',
        wallZ(WEST - 0.1, NORTH, SOUTH, 0.7),
        wallZ(3.9, -21, -13, 1.3),
    ),
    alone(
        'east',
        wallZ(EAST + 0.1, NORTH, 1, 0.7),
        wallZ(EAST + 0.1, 6, SOUTH, 0.7),
        wallX(52.1, EAST, NORTH, 0.7),
    ),
    alone('behind', wallX(3.9, 52.1, -21.1, 1.5)),
];

/** The gate of the school is closed, and the last house of the hill road. */
export const shut = {
    school: [39.7, 42.3, NORTH - 0.15, NORTH + 0.05, 2],
    hill: [EAST - 0.1, EAST + 0.1, 1, 6, 2],
} satisfies Record<string, Box>;

/** At the market, in the morning. */
const stalls: readonly Group[] = [
    alone('fruit', marketStall(6.2, -15.2, C.red, 'fruit', 2)),
    alone('pots', marketStall(17.6, -18.8, C.leaf, 'pots', 3)),
    alone(
        'coffee',
        marketStall(AT.coffeeStall.x, AT.coffeeStall.z, C.teal, 'coffee', 4),
    ),
    alone('flowers', marketStall(18, -14.9, C.pink, 'flowers', 5)),
];

type Changes = Partial<Omit<StreetMap, 'place'>> & {
    at: StreetMap['place']['spawn'];
    /** The market and the lanes behind are open. */
    open?: boolean;
    add?: readonly Placed[];
};
export function town({
    at,
    open,
    add = [],
    groups = [],
    ...own
}: Changes): StreetMap {
    const all: Group[] = [
        { key: 'always', list: [...always, ...add] },
        ...houses,
        ...(open
            ? stalls
            : [
                  alone('closed1', barrier(12, 15.8, NORTH - 0.3)),
                  alone('closed2', barrier(20.5, 22.9, NORTH - 0.3)),
                  alone('closed3', barrier(49.3, 52.1, NORTH - 0.3)),
              ]),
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
        // The weather wants at least one: this one is far away.
        puddles: [[-60, -60, 0.5]],
        sheets: [],
        crates: [],
        lamps: [
            { x: 4.3, z: 5, pole: true },
            { x: 27.2, z: 4.8, pole: true },
            { x: 44.2, z: 4.8, pole: true },
        ],
        shines: [{ x: 26.5, z: -6.2, w: 4, color: '#ffcf7a' }],
        middle: -3,
        dry: true,
        ...own,
    };
}
