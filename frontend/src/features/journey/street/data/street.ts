/*
 * The street of Detective Town, in metres: one for all chapters, on one evening. It runs along x,
 * and the camera looks north (-z) from above. North of the street, from west to east: Bu's house,
 * two houses with awnings, flowers and a blue gate, the blue gate of Nam's shop, the noodle stall, a
 * green gate, Ms. Hoa's house, more houses, the way back out of the lane, and Mr. Tu's booth at the
 * gate to the theatre. A lane runs behind them, from the shop to the plaza.
 */
import type { Box, Circle } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap, Toy } from '../chapter';
import { within, type Area, type Spot } from '../logic/spot';
import {
    awning,
    bars,
    bin,
    booth,
    boxes,
    bushes,
    canal,
    ceilingLamp,
    counter,
    doorstep,
    ground,
    home,
    lantern,
    machine,
    paving,
    rail,
    roof,
    round,
    scooter,
    shelf,
    shopWall,
    solid,
    stairs,
    stall,
    theatre,
    wallX,
    wallZ,
} from './parts';

const NORTH = -2.5;
const SOUTH = 2.6;
const WEST = -5;
const EAST = 62;
/** Behind the shop and the houses. */
export const LANE = { north: -9.6, south: -6.6, end: 52.5 };
/** The way from the plaza back to the street. */
export const BACK = { x0: 53, x1: 55.8 };
export const PLAZA: Area = [46, BACK.x0, -23, -17];

/** At Bu's door. */
export const START = { x: 0, z: -1.5, face: 0, yaw: 0 };
export const SHOP: Area = [19, 26, -10.4, -5];
export const inShop = (spot: Spot) => within(SHOP, spot);

/** Between the gate of the shop and its door. */
export const YARD = { x: 24.2, z: -3.7 };

/** On the wall behind the counter of the shop. */
export const WALL = { clock: 20.9, map: 23 };

export type GateId = 'flowers' | 'shop' | 'green';
export const gates: Record<
    GateId,
    Spot & { colour: 'blue' | 'green'; w: number }
> = {
    flowers: { x: 18.1, z: NORTH, colour: 'blue', w: 1.8 },
    shop: { x: 24.2, z: NORTH, colour: 'blue', w: 1.8 },
    green: { x: 31.5, z: NORTH, colour: 'green', w: 1.8 },
};
/** From the shop to the lane. */
export const BACK_DOOR: Box = [25.9, 26.1, -8.85, -7.35, 2.4];

/** From Bu's door, under the awnings, where the rain has not washed them away. */
export const prints: readonly (Spot & { face: number })[] = Array.from(
    { length: 21 },
    (_, i) => {
        const x = 0.9 + i * 0.47;
        return {
            x,
            z: -1.75 + Math.sin(x * 0.7) * 0.22 + (i % 2 ? 0.13 : -0.13),
            face: Math.PI / 2 - Math.cos(x * 0.7) * 0.15,
        };
    },
);
/** Things that answer when you touch them. */
export const toys: readonly Toy[] = [
    { id: 'chime', kind: 'chime', x: -2.3, z: -2.2, y: 1.9 },
    { id: 'cat', kind: 'cat', x: 6.4, z: 2.3, y: 0.5 },
    { id: 'machine', kind: 'machine', x: 11.9, z: -2.2, y: 1.2 },
    { id: 'radio', kind: 'radio', x: 21.8, z: -2.35, y: 1.3 },
    { id: 'bike', kind: 'bike', x: 36, z: 1.9, y: 1 },
    { id: 'lantern', kind: 'lantern', x: 41.5, z: -2.3, y: 1.5 },
    { id: 'machine2', kind: 'machine', x: 47.5, z: -2.2, y: 1.2 },
    { id: 'cat2', kind: 'cat', x: 55.2, z: -8.5, y: 0.5 },
    { id: 'chime2', kind: 'chime', x: 59, z: -2.2, y: 1.9 },
];

/** Water on the road: slower, and it splashes. */
export const puddles: readonly Circle[] = [
    [3.4, 0.9, 0.75],
    [9, 0.2, 0.9],
    [16, 0.7, 0.8],
    [22.6, 1, 0.9],
    [33.5, 0.3, 0.9],
    [39.5, -0.9, 0.9],
    [45, 0.9, 1],
    [51, -0.3, 0.8],
    [31.6, -8.9, 0.7],
    [42.6, -7.4, 0.8],
    [44, -8.9, 0.7],
    [48.9, -14.4, 0.7],
    [49.5, -19.2, 0.9],
    [53.8, -14.6, 0.7],
    [54.9, -6.2, 0.8],
];
/** Wet sheets on a line: walk around them, or push through. */
export const sheets: readonly Area[] = [
    [42, 42.4, -9.5, -8],
    [47.1, 48.5, -12.2, -11.8],
    [54.3, 55.7, -10.4, -10],
];
/** In the lane and on the way back. Too long to go round, low enough to jump over. */
export const crates: readonly Box[] = [
    [34, 34.45, LANE.north, LANE.south, 0.32],
    [44.6, 45.05, LANE.north, LANE.south, 0.32],
    [BACK.x0, BACK.x1, -17.4, -16.95, 0.32],
];

/** Who else is out tonight. */
export const people = {
    vendor: { x: 27.87, z: -2.1, face: 0.1 },
    auntie: { x: 43.6, z: -9.2, face: -0.9 },
    uncle: { x: 46.8, z: -18.5, face: 0.9 },
} as const;
/** From the plaza to the way back. */
export const PLAZA_GATE: Box = [52.9, 53.1, -21.9, -19.7, 2];

/** Mr. Tu's: he sits at [61.2, -1.72], and things lie on the sill, 1 metre high. */
export const BOOTH: Area = [60.4, EAST, NORTH, -1.2];

/** Lanterns; the wet road shows them again. */
export const lamps: readonly (Spot & { pole?: boolean })[] = [
    { x: 9.6, z: 2.2, pole: true },
    { x: 20.4, z: 2.2, pole: true },
    { x: 39.3, z: 2.2, pole: true },
    { x: 50.6, z: 2.2, pole: true },
    { x: 2.4, z: NORTH + 0.4 },
    { x: 39.2, z: -14.3 },
    { x: 46.4, z: -20.4, pole: true },
];
/** Other light on the wet road. */
export const shines: readonly (Spot & { w: number; color: string })[] = [
    { x: 11.9, z: -1.9, w: 0.9, color: '#a9d8ff' },
    { x: 14.8, z: -1.6, w: 1.6, color: '#ffb46a' },
    { x: 21.8, z: NORTH, w: 0.8, color: '#ffcf7a' },
    { x: 26.4, z: -1.9, w: 0.7, color: '#ff9a5a' },
    { x: 29.6, z: -1.9, w: 0.7, color: '#ff9a5a' },
    { x: 34.6, z: NORTH, w: 0.8, color: '#ffcf7a' },
    { x: 41.5, z: -2.1, w: 0.7, color: '#ff6a55' },
    { x: 47.5, z: -1.9, w: 0.9, color: '#a9d8ff' },
    { x: 36, z: LANE.north, w: 0.8, color: '#ffcf7a' },
    { x: 45.2, z: LANE.north, w: 0.8, color: '#ffcf7a' },
];
/** No rain in here. */
export const roofs: readonly Area[] = [SHOP, [25.3, 30.7, -5, -1.7], BOOTH];

const pots = (x: number, z: number, n: number, seed: number): Placed => ({
    piece: 'pots',
    at: [x, z],
    seed,
    options: { n },
});

const alone = (...list: Placed[]): Group[] =>
    list.map((placed) => ({
        key: `${placed.piece} ${placed.at.join(' ')}`,
        list: [placed],
    }));

/** What a chapter may leave out. The scene draws the prints and the people. */
const extras = {
    prints: [],
    blueScooter: [scooter(37, -9.2, C.blue)],
    redScooter: [scooter(45.95, -9.2, '#e0312f')],
    bike: [{ piece: 'bike', at: [36, 1.95] }],
    vendor: [round(people.vendor.x, people.vendor.z, 0.2)],
    auntie: [round(people.auntie.x, people.auntie.z, 0.24)],
    uncle: [round(people.uncle.x, people.uncle.z, 0.24)],
} satisfies Record<string, Placed[]>;
export type Extra = keyof typeof extras;

const always: readonly Placed[] = [
    ground(WEST, EAST, NORTH, SOUTH + 0.1),
    ground(-2.2, 2.2, NORTH, -1, { h: 0.1, color: '#d9b9a8' }),
    paving(WEST, EAST, NORTH, SOUTH),
    // The yard and the shop
    ground(23.3, 25.1, SHOP[3], NORTH),
    ground(...SHOP, { h: 0.02, color: '#c79a86' }),
    // Behind them
    ground(SHOP[1], LANE.end, LANE.north, LANE.south),
    paving(SHOP[1], LANE.end, LANE.north, LANE.south),
    ground(28, 30.6, -15, LANE.north),
    ground(38, 40.4, -14.6, LANE.north),
    ground(46.9, 49.5, PLAZA[3], LANE.north),
    ground(...PLAZA),
    paving(...PLAZA),
    ground(...BACK_LANE()),
    paving(...BACK_LANE()),
    // What you see but never stand on
    ground(-20, 100, -44, 3, {
        h: -0.03,
        walkable: false,
        color: '#7f7192',
    }),
    ground(EAST, 96, NORTH, SOUTH, { walkable: false }),

    // The water side
    rail(WEST, EAST, SOUTH + 0.1),
    canal(-16, 90, SOUTH + 0.2),
    wallZ(WEST - 0.1, NORTH, SOUTH, 0.8),
    // Shut: the theatre is behind it
    bars(EAST + 0.1, -1.2, SOUTH),
    ...lamps.map(({ x, z, pole }) => lantern(x, z, { pole })),

    // Houses along the street
    home(-3.6, 3.6, NORTH, { floors: 1, wall: C.butter, d: 2.6 }, 4),
    pots(-2.9, -2.2, 2, 3),
    home(WEST, -3.6, NORTH, { floors: 2, wall: C.rose }),
    home(3.6, 7.6, NORTH, { floors: 2, wall: C.sage, front: 'window' }),
    awning(3.7, 7.5, NORTH, C.teal),
    home(7.6, 11.2, NORTH, { floors: 1, wall: C.clay, front: 'shutter' }),
    awning(7.7, 11.1, NORTH, C.pink),
    home(11.2, 12.6, NORTH, { floors: 2, wall: C.plaster }),
    machine(11.9, NORTH + 0.3),
    home(12.6, 17, NORTH, { floors: 1, wall: C.rose, shop: 'florist' }),
    wallX(17, 17.2, NORTH - 0.15, 2.1),
    wallX(19, 19.2, NORTH - 0.15, 2.1),
    home(17, 19.2, -5.2, { floors: 1, wall: C.sky, front: 'window' }),

    // The gates of the wrong houses stay shut
    ...(['flowers', 'green'] as const).map((id) => {
        const { x, z, w } = gates[id];
        return solid(x - w / 2, x + w / 2, z - 0.3, z, 2.2);
    }),

    // Inside the shop
    wallZ(SHOP[0], SHOP[2], SHOP[3], 2.9, '#94638f'),
    wallX(SHOP[0], SHOP[1], SHOP[2], 2.9, '#94638f'),
    shopWall(22.5, SHOP[2], WALL.clock, WALL.map),
    shelf(19.15, 19.75, -10.1, -6.9),
    counter(21.2, 24.3, -8.05, -7.4),
    boxes(20.5, -5.9, 5, 2),
    solid(19.95, 21.1, -6.2, -5.6, 0.85),
    boxes(25.2, -10.05, 4, 5),
    solid(24.6, 25.8, -10.3, -9.85, 0.8),
    ceilingLamp(22.6, -6.6),
    ceilingLamp(22.6, -9.2),

    // The toys that stand in the way
    machine(47.5, NORTH + 0.3),
    { piece: 'bench', at: [6.7, 2.35], turn: 2 },
    { piece: 'basket', at: [55.3, -8.5] },

    // The north side of the lane, too far back to hide anybody
    home(SHOP[1], 28, LANE.north, { floors: 2, wall: C.plaster }),
    home(8, 14, -7, { floors: 3, wall: C.sky }),
    home(1, 7, -7, { floors: 3, wall: C.plaster }),
    home(-6, 0, -7, { floors: 3, wall: C.sage }),
    home(14, 19, -11, { floors: 3, wall: C.sage }),
    home(19, 26, -11.2, { floors: 2, wall: C.rose }),
    // Low walls to the south of it
    wallX(SHOP[1] + 0.1, LANE.end, LANE.south, 0.5),
    wallZ(LANE.end + 0.1, LANE.north, LANE.south, 1.6),
    bin(51.9, -9),
    // Under the lights
    ...(
        [
            [28.2, -9.8, 2.2, -1.6],
            [30.4, -11.4, -2.2, -1.6],
            [28.2, -13, 2.2, -1.6],
        ] as const
    ).map(([x, z, dx, dz]): Placed => ({
        piece: 'lights',
        at: [x, z],
        options: { to: [dx, dz], h: 2.7, sag: 0.3, pool: true },
    })),
    bin(30.1, -14.5),
    ...stairs(47, 49.4, PLAZA[2]),
    wallX(46, 47, PLAZA[2], 1.6),
    wallX(49.4, BACK.x1, PLAZA[2], 1.6),
    wallZ(46, PLAZA[2], PLAZA[3], 1.6),
    home(38, 40.4, -14.6, { floors: 1, wall: C.sky, front: 'shutter' }),
    home(28, 30.6, -15, { floors: 1, wall: C.sage }),
    home(41.5, 46.5, -23.3, { floors: 2, wall: C.clay }),
    home(49.6, 55.8, -23.3, { floors: 2, wall: C.butter }),
    // The street beyond
    wallZ(BACK.x1 + 0.1, PLAZA[2], NORTH - 2.6, 1.4),
    home(55.9, EAST, NORTH, { floors: 2, wall: C.sage }),
    home(EAST, 67, NORTH, { floors: 1, wall: C.rose }),
    theatre(92, 0),
    // Gardens nobody goes into
    ground(30.6, 38, -18, -12.2, { walkable: false, color: '#6d9a78' }),
    ground(40.4, 46, -17, -12.2, { walkable: false, color: '#6d9a78' }),
    ground(49.6, 52.9, -17, -12.2, { walkable: false, color: '#6d9a78' }),
    ground(38, 46, -24, -17, { walkable: false, color: '#6d9a78' }),
    ground(56, 66, -24, -5.1, { walkable: false, color: '#6d9a78' }),
    ground(-16, WEST - 0.2, -8, SOUTH, {
        walkable: false,
        color: '#6d9a78',
    }),
    ...(
        [
            [32.6, -14.4],
            [36.2, -15],
            [43.4, -15.2],
            [43.2, -20.4],
            [60.2, -8.6],
            [59.8, -14.4],
            [60.4, -20],
            [-8, -0.6],
            [-10, -5],
        ] as const
    ).map(([x, z]): Placed => ({
        piece: 'tree',
        at: [x, z],
        options: { r: 0.2 },
    })),
    bushes(49.8, 52.7, -14.4),
    bushes(41, 45.6, -13),
    bushes(56.4, 60, -11.4),
    bushes(56.4, 60, -17),
];

function BACK_LANE() {
    return [BACK.x0, BACK.x1, PLAZA[2], NORTH] as const;
}

const groups: readonly Group[] = [
    {
        key: 'shop',
        sinks: inShop,
        list: [
            // In front of it, with a radio in the window
            home(
                19.2,
                23.1,
                NORTH,
                { floors: 0, wall: C.sky, d: 2.3, front: 'radio' },
                7,
            ),
            wallX(SHOP[0], 23.3, SHOP[3], 2.9),
            wallX(25.1, SHOP[1], SHOP[3], 2.9),
            wallZ(SHOP[1], SHOP[2], BACK_DOOR[2], 2.9),
            wallZ(SHOP[1], BACK_DOOR[3], SHOP[3], 2.9),
        ],
    },
    {
        key: 'hoa',
        list: [
            home(36.6, 40.4, NORTH, { floors: 0, wall: C.butter }),
            doorstep(38.5, NORTH),
        ],
    },
    { key: 'booth', list: [booth(...BOOTH)] },
    { key: 'roof', sinks: inShop, flat: true, list: [roof(...SHOP)] },
    {
        key: 'yard',
        sinks: inShop,
        list: [wallZ(23.2, SHOP[3], NORTH, 2), wallZ(25.2, SHOP[3], NORTH, 2)],
    },
    {
        key: 'stall',
        // And when you are behind it, so you see who calls from there.
        sinks: (you) => inShop(you) || (you.z < -5 && you.x > SHOP[1]),
        list: [stall(25.5, 30.4, -4.7, NORTH)],
    },
    ...alone(
        wallX(30.4, 30.6, NORTH - 0.15, 2.1),
        wallX(32.4, 32.6, NORTH - 0.15, 2.1),
        home(32.6, 36.6, NORTH, { floors: 0, wall: C.rose, front: 'window' }),
        home(40.4, 44.6, NORTH, { floors: 0, wall: C.sage, front: 'shutter' }),
        home(44.6, 48.8, NORTH, { floors: 0, wall: C.clay, front: 'grille' }),
        home(48.8, 52.9, NORTH, { floors: 0, wall: C.sky, front: 'window' }),
        // Between the lane and the plaza
        home(30.6, 34.2, LANE.north, { floors: 1, wall: C.clay }),
        home(34.2, 38, LANE.north, {
            floors: 2,
            wall: C.butter,
            front: 'window',
        }),
        home(40.4, 43.6, LANE.north, {
            floors: 1,
            wall: C.rose,
            front: 'shutter',
        }),
        home(43.6, 46.9, LANE.north, {
            floors: 1,
            wall: C.sage,
            front: 'window',
        }),
        home(49.5, 52.8, LANE.north, {
            floors: 0,
            wall: C.plaster,
            front: 'grille',
        }),
        wallX(40.4, 46.9, PLAZA[3], 1.2),
        wallX(49.5, BACK.x0, PLAZA[3], 1.2),
        wallZ(28, -15, LANE.north, 1.6),
        wallZ(30.6, -15, LANE.north, 1.6),
        wallZ(38, -14.6, LANE.north, 1.6),
        wallZ(40.4, -14.6, LANE.north, 1.6),
        wallZ(46.9, PLAZA[3], LANE.north - 2.6, 1.6),
        wallZ(49.5, PLAZA[3], LANE.north - 2.6, 1.6),
        // Along the lane back, with the gate in the middle
        wallZ(BACK.x0, PLAZA[2], PLAZA_GATE[2], 1.4),
        wallZ(BACK.x0, PLAZA_GATE[3], NORTH, 1.4),
    ),
];

/** Shut doors, for `solids` of the walker. The two other gates never open. */
export const shut: Record<'shop' | 'backDoor' | 'plaza', Box> = {
    shop: [gates.shop.x - 0.9, gates.shop.x + 0.9, NORTH - 0.2, NORTH, 2],
    backDoor: BACK_DOOR,
    plaza: PLAZA_GATE,
};
export type DoorId = keyof typeof shut;

type Changes = Partial<Omit<StreetMap, 'place'>> & {
    /** Where you start. */
    at?: typeof START;
    /** Your own pieces. They never sink; for one that hides Bu, give a group in `groups`. */
    add?: readonly Placed[];
};
/**
 * The street with your own things on top. `groups` come on top too; any other list you give stands
 * in place of the shared one, so write `puddles: [...puddles, mine]`.
 */
export function onStreet({
    at = START,
    add = [],
    groups: more = [],
    without = [],
    ...own
}: Changes = {}): StreetMap {
    const kept = (Object.keys(extras) as Extra[])
        .filter((name) => !without.includes(name))
        .flatMap((name): readonly Placed[] => extras[name]);
    const all: Group[] = [
        { key: 'always', list: [...always, ...kept, ...add] },
        ...groups,
        ...more,
    ];
    return {
        place: toPlace(
            all.flatMap(({ list }) => list),
            at,
        ),
        groups: all,
        without,
        rooms: [{ area: SHOP, h: 2.9, front: 'shop' }],
        roofs,
        toys: toys.filter(({ id }) => !without.some((name) => name === id)),
        puddles,
        sheets,
        crates,
        lamps,
        shines,
        middle: -8,
        ...own,
    };
}

/** Where you stand in front of something. The README has them as a table. */
export const spots = {
    bu: { x: 0, z: -1.5 },
    sageDoor: { x: 4.5, z: -1.6 },
    clayDoor: { x: 9.4, z: -1.6 },
    machine: { x: 11.9, z: -1.5 },
    florist: { x: 14.8, z: -1 },
    flowersGate: { x: 18.1, z: -1.9 },
    shopGate: { x: 24.2, z: -1.9 },
    yard: YARD,
    shop: { x: 24.2, z: -6 },
    stall: { x: 28, z: -0.9 },
    greenGate: { x: 31.5, z: -1.9 },
    roseDoor: { x: 33.5, z: -1.9 },
    hoa: { x: 38.5, z: -1.7 },
    shutter: { x: 42.5, z: -1.9 },
    grille: { x: 46, z: -1.9 },
    skyDoor: { x: 49.7, z: -1.9 },
    eastDoor: { x: 58.95, z: -1.7 },
    booth: { x: 61.2, z: -0.8 },
    lane: { x: 32, z: -8.1 },
    lights: { x: 29.3, z: -12 },
    blueDeadEnd: { x: 39.2, z: -12 },
    toPlaza: { x: 48.2, z: -11 },
    laneEnd: { x: 51.5, z: -8 },
    plaza: { x: 49.5, z: -20 },
    stairs: { x: 48.2, z: -22.3 },
    wayBack: { x: 54.4, z: -12.5 },
} satisfies Record<string, Spot>;
