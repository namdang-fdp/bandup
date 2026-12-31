/*
 * The street, in metres. It runs along x; you start at [0, -1.4], in front of Bu's house, and the
 * camera looks north (-z) from above. North of the street, from west to east: Bu's house, two
 * houses with awnings, flowers and a blue gate, the blue gate of the shop, the noodle stall, a
 * green gate, more houses, and the way back out of the chase. The chase runs behind them.
 */
import type { Box, Circle } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import type { Branch, GateId, ItemId } from './mission';
import {
    block,
    counter,
    ground,
    home,
    shelf,
    stall,
    stairs,
    wallX,
    wallZ,
} from './parts';

export type Spot = { x: number; z: number };
type Area = readonly [x0: number, x1: number, z0: number, z1: number];
export const within = ([x0, x1, z0, z1]: Area, { x, z }: Spot) =>
    x > x0 && x < x1 && z > z0 && z < z1;

const NORTH = -2.5;
const SOUTH = 2.6;
const WEST = -5;
const EAST = 62;
/** The lane of the chase. */
const LANE = { north: -9.6, south: -6.6, end: 52.5 };
/** The lane that leads back to the street. */
const BACK = { x0: 53, x1: 55.8 };
const PLAZA: Area = [46, BACK.x0, -23, -17];

export const START = { x: 0, z: -1.5, face: 0, yaw: 0 };
/** Where you go on after a reload. */
export const RESUME: Record<'trail' | 'shop' | 'chase' | 'done', Spot[]> = {
    trail: [START],
    shop: [{ x: 24.2, z: -5.9 }],
    chase: [
        { x: 25.2, z: -8.1 },
        { x: 32, z: -8.1 },
        { x: 48.2, z: -10.5 },
        { x: 54.4, z: -20 },
    ],
    done: [{ x: 29, z: -0.6 }],
};

export const SHOP: Area = [19, 26, -10.4, -5];
export const inShop = (spot: Spot) => within(SHOP, spot);

/** What asks a question, and how high above the floor it is. */
export const items: Record<Exclude<ItemId, 'ribbon'>, Spot & { y: number }> = {
    clock: { x: 20.9, z: -10.2, y: 1.95 },
    map: { x: 23, z: -10.2, y: 1.6 },
    bell: { x: 21.7, z: -7.7, y: 1 },
    phone: { x: 23.8, z: -7.7, y: 1 },
    tape: { x: 20.5, z: -5.9, y: 0.95 },
};
/** Nam goes from one to the next while he works. `face` is where he looks there. */
export const rounds: readonly (Spot & { face: number })[] = [
    { x: 20.1, z: -8.6, face: -Math.PI / 2 },
    { x: 22.6, z: -8.75, face: 0 },
    { x: 25.1, z: -9.6, face: Math.PI / 2 },
    { x: 22.6, z: -8.75, face: 0 },
];
/** Where he hides his bag. */
export const CORNER = { x: 24.9, z: -7.3, face: 0 };
export const BAG = { x: 25.4, z: -6.1 };

export const gates: Record<
    GateId,
    Spot & { colour: 'blue' | 'green'; w: number }
> = {
    flowers: { x: 18.1, z: NORTH, colour: 'blue', w: 1.8 },
    shop: { x: 24.2, z: NORTH, colour: 'blue', w: 1.8 },
    green: { x: 31.5, z: NORTH, colour: 'green', w: 1.8 },
};
/** The door Nam runs out of, and what falls over behind him. */
export const BACK_DOOR: Box = [25.9, 26.1, -8.85, -7.35, 2.4];

/** Under the awnings, where the rain has not washed them away. */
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
export const TYRES: Spot = { x: 11.6, z: -1.3 };
export const SLIP: Spot = { x: 12.1, z: -0.7 };

/** Things that answer when you touch them. */
export type Toy =
    'chime' | 'cat' | 'machine' | 'radio' | 'bike' | 'vendor' | 'lantern';
export const toys: readonly (Spot & { id: string; kind: Toy; y: number })[] = [
    { id: 'chime', kind: 'chime', x: -2.3, z: -2.2, y: 1.9 },
    { id: 'cat', kind: 'cat', x: 6.2, z: 1.9, y: 0.5 },
    { id: 'machine', kind: 'machine', x: 11.9, z: -2.2, y: 1.2 },
    { id: 'radio', kind: 'radio', x: 21.4, z: -2.35, y: 1.2 },
    { id: 'vendor', kind: 'vendor', x: 28, z: -2.7, y: 1.5 },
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
    [36.4, 36.8, -9.5, -8],
    [47.1, 48.5, -12.2, -11.8],
    [54.3, 55.7, -10.4, -10],
];
/** Too long to go round, low enough to jump over. */
export const crates: readonly Box[] = [
    [26.35, 26.8, -9, -7.2, 0.32],
    [34, 34.45, LANE.north, LANE.south, 0.32],
    [44.6, 45.05, LANE.north, LANE.south, 0.32],
    [BACK.x0, BACK.x1, -17.4, -16.95, 0.32],
];

/** Where Nam waits for you, then runs on along the way to the next one. */
export const rests: readonly {
    way: readonly Spot[];
    /** How near you come before he runs on. */
    near: number;
}[] = [
    {
        way: [
            { x: 26.6, z: -8.1 },
            { x: 32, z: -8.1 },
            { x: 36.6, z: -7.3 },
        ],
        near: 5.4,
    },
    {
        way: [
            { x: 41, z: -8.1 },
            { x: 48.2, z: -8.1 },
            { x: 48.2, z: -16.6 },
        ],
        near: 8,
    },
    {
        way: [
            { x: 48.6, z: -18.5 },
            { x: 52.5, z: -20.8 },
            { x: 54.4, z: -20.8 },
            { x: 54.4, z: -13.2 },
        ],
        near: 5.4,
    },
    {
        way: [
            { x: 54.4, z: -3 },
            { x: 52.6, z: -0.7 },
            { x: 45, z: -0.7 },
        ],
        near: 6,
    },
    { way: [{ x: 30.4, z: -0.5 }], near: 0 },
];
/** You are at a fork, and somebody calls from `from`. */
export const calls: readonly { area: Area; from: Spot & { y: number } }[] = [
    { area: [26.3, 31.5, -15, -6.6], from: { x: 29.4, z: -5.3, y: 1.6 } },
    { area: [36, 52.6, -14.6, -6.6], from: { x: 43.7, z: -9.9, y: 3.2 } },
    { area: [46, 53, -27, -14.8], from: { x: 47, z: -17.7, y: 1.6 } },
];
/** You took this way. */
export const branches: Record<Branch, Area> = {
    stall: [32, 34, LANE.north, LANE.south],
    lights: [28, 30.6, -15, -11.4],
    blue: [38, 40.4, -14.6, -11.4],
    red: [46.9, 49.5, -14.6, -11],
    straight: [50.6, LANE.end, LANE.north, LANE.south],
    stairs: [47, 49.4, -28.4, -24],
    gate: [BACK.x0 + 0.4, BACK.x1, -23, -17.5],
};
/** Nam runs out of breath under the roof of the stall. */
export const CATCH = { x: 30.4, z: -0.5, reach: 2 };
/** Closed until Nam has run through them. */
export const PLAZA_GATE: Box = [52.9, 53.1, -21.9, -19.7, 2];

/** Something the camera may have to look through goes in a group of its own. */
export type Group = { key: string; list: readonly Placed[] };

const alone = (...list: Placed[]): Group[] =>
    list.map((placed) => ({
        key: `${placed.piece} ${placed.at.join(' ')}`,
        list: [placed],
    }));

const always: Group = {
    key: 'always',
    list: [
        ground(WEST, EAST, NORTH, SOUTH + 0.1),
        ground(-2.2, 2.2, NORTH, -1, { h: 0.1, color: '#d9b9a8' }),
        // The yard and the shop
        ground(23.3, 25.1, SHOP[3], NORTH),
        ground(...SHOP, { h: 0.02, color: '#c79a86' }),
        // Behind them
        ground(SHOP[1], LANE.end, LANE.north, LANE.south),
        ground(28, 30.6, -15, LANE.north),
        ground(38, 40.4, -14.6, LANE.north),
        ground(46.9, 49.5, PLAZA[3], LANE.north),
        ground(...PLAZA),
        ground(...BACK_LANE()),
        // What you see but never stand on
        ground(-20, 80, -40, 3, {
            h: -0.03,
            walkable: false,
            color: '#8d7f9a',
        }),

        // The canal side
        block(WEST, EAST, SOUTH, SOUTH + 0.2, 0.7, '#d8c6d8'),
        block(WEST - 0.2, WEST, NORTH, SOUTH, 0.8, '#d8c6d8'),
        block(EAST, EAST + 0.2, NORTH, SOUTH, 0.8, '#d8c6d8'),

        // Houses along the street
        home(-3.6, 3.6, NORTH, { floors: 1, wall: '#f6d98f', seed: 1 }),
        home(WEST, -3.6, NORTH, { floors: 2, wall: '#e9a9bd', seed: 2 }),
        home(3.6, 7.6, NORTH, { floors: 2, wall: '#9dc3a0', awning: true }),
        home(7.6, 11.2, NORTH, { floors: 1, wall: '#e08a62', awning: true }),
        home(11.2, 12.6, NORTH, { floors: 2, wall: '#f3d3cc', plain: true }),
        home(12.6, 17, NORTH, { floors: 1, wall: '#e9a9bd', shop: 'florist' }),
        wallX(17, 19.2, NORTH - 0.15, 2.3),

        // The gates of the wrong houses stay shut
        ...(['flowers', 'green'] as const).map((id) => {
            const { x, z, w } = gates[id];
            return block(x - w / 2, x + w / 2, z - 0.3, z, 2.2, null);
        }),

        // Inside the shop
        wallZ(SHOP[0], SHOP[2], SHOP[3], 2.9),
        wallX(SHOP[0], SHOP[1], SHOP[2], 2.9),
        shelf(19.15, 19.75, -10.1, -6.9),
        counter(21.2, 24.3, -8.05, -7.4),
        block(20.1, 20.9, -6.3, -5.5, 0.85, '#d9a066'),
        block(24.4, 25.7, -10.25, -10, 1.1, '#d9a066'),
        block(BAG.x - 0.25, BAG.x + 0.25, BAG.z - 0.2, BAG.z + 0.2, 0.6, null),

        // The toys that stand in the way
        block(11.45, 12.35, NORTH, -1.95, 1.7, null),
        block(47.05, 47.95, NORTH, -1.95, 1.7, null),
        block(35.3, 36.7, 1.75, 2.15, 0.9, null),
        block(6.0, 7.4, 1.8, 2.2, 0.45, '#ecd9cf'),
        block(54.9, 55.6, -8.8, -8.2, 0.4, '#b87a52'),

        // The north side of the lane, too far back to hide anybody
        home(SHOP[1], 28, LANE.north, { floors: 2, wall: '#f3d3cc' }),
        home(14, 26, -11, { floors: 2, wall: '#e9a9bd', plain: true }),
        // Low walls to the south of it
        wallX(SHOP[1] + 0.1, LANE.end, LANE.south, 0.9),
        wallZ(LANE.end + 0.1, LANE.north, LANE.south, 1.6),
        ...stairs(47, 49.4, PLAZA[2]),
        wallX(46, 47, PLAZA[2], 1.6),
        wallX(49.4, BACK.x1, PLAZA[2], 1.6),
        wallZ(46, PLAZA[2], PLAZA[3], 1.6),
        home(38, 40.4, -14.6, { floors: 1, wall: '#a9cbe0' }),
        home(28, 30.6, -15, { floors: 1, wall: '#9dc3a0' }),
        home(43, 47, -23.3, { floors: 2, wall: '#e08a62' }),
        home(49.4, 55.8, -23.3, { floors: 2, wall: '#f6d98f' }),
        // The street beyond
        wallZ(BACK.x1 + 0.1, PLAZA[2], NORTH, 1.5),
        home(55.9, EAST, NORTH, { floors: 2, wall: '#9dc3a0' }),
    ],
};

function BACK_LANE() {
    return [BACK.x0, BACK.x1, PLAZA[2], NORTH] as const;
}

export const groups: readonly Group[] = [
    always,
    {
        key: 'shop',
        list: [
            // In front of it, with a radio in the window
            home(19.2, 23.1, NORTH, { floors: 0, wall: '#a9cbe0', d: 2.3 }),
            wallX(SHOP[0], 23.3, SHOP[3], 2.9),
            wallX(25.1, SHOP[1], SHOP[3], 2.9),
            wallZ(SHOP[1], SHOP[2], BACK_DOOR[2], 2.9),
            wallZ(SHOP[1], BACK_DOOR[3], SHOP[3], 2.9),
            // Over the doors, and the roof: nobody bumps into those.
            block(SHOP[0], SHOP[1], SHOP[2], SHOP[3], 3.1, '#c9645a', 2.9),
        ],
    },
    {
        key: 'yard',
        list: [wallZ(23.2, SHOP[3], NORTH, 2), wallZ(25.2, SHOP[3], NORTH, 2)],
    },
    { key: 'stall', list: [stall(25.5, 30.4, -4.7, NORTH)] },
    ...alone(
        wallX(30.4, 32.6, NORTH - 0.15, 2.3),
        home(32.6, 36.6, NORTH, { floors: 0, wall: '#e9a9bd' }),
        home(36.6, 40.4, NORTH, { floors: 0, wall: '#f6d98f' }),
        home(40.4, 44.6, NORTH, { floors: 0, wall: '#9dc3a0' }),
        home(44.6, 48.8, NORTH, { floors: 0, wall: '#e08a62' }),
        home(48.8, 52.9, NORTH, { floors: 0, wall: '#a9cbe0' }),
        // Between the lane and the plaza
        home(30.6, 34.2, LANE.north, { floors: 1, wall: '#e08a62' }),
        home(34.2, 38, LANE.north, { floors: 2, wall: '#f6d98f' }),
        home(40.4, 43.6, LANE.north, { floors: 1, wall: '#e9a9bd' }),
        home(43.6, 46.9, LANE.north, { floors: 1, wall: '#9dc3a0' }),
        home(49.5, 52.8, LANE.north, { floors: 0, wall: '#f3d3cc' }),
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

/** The ground as it is when everything is open. `mission` closes what is shut. */
export const street = toPlace(
    groups.flatMap(({ list }) => list),
    START,
);
export const shut: Record<'shop' | 'backDoor' | 'plaza', Box> = {
    shop: [gates.shop.x - 0.9, gates.shop.x + 0.9, NORTH - 0.2, NORTH, 2],
    backDoor: BACK_DOOR,
    plaza: PLAZA_GATE,
};
