/*
 * The street, in metres. It runs along x; you start at [0, -1.4], in front of Bu's house, and the
 * camera looks north (-z) from above. North of the street, from west to east: Bu's house, two
 * houses with awnings, flowers and a blue gate, the blue gate of the shop, the noodle stall, a
 * green gate, more houses, and the way back out of the chase. The chase runs behind them.
 */
import type { Box, Circle } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import { within, type Area, type Spot } from '../../logic/spot';
import type { Post } from '../logic/shop';
import type { Group, StreetMap, Toy } from '../../chapter';
import type { Rest } from '../../engine/person';
import { said, type Branch, type GateId, type ItemId } from './mission';
import {
    awning,
    bin,
    boxes,
    bushes,
    canal,
    ceilingLamp,
    counter,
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
    tyres,
    wallX,
    wallZ,
} from '../../data/parts';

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
/** Where Nam works. `face` is where he looks there, so the rest of the shop is yours. */
export const posts: Record<Post, Spot & { face: number }> = {
    shelf: { x: 20.1, z: -9, face: -Math.PI / 2 },
    // Close enough to the map to notice you there
    counter: { x: 22.75, z: -8.75, face: 0 },
    door: { x: 25.4, z: -8.2, face: Math.PI / 2 },
};
/** Where you stand to search something. */
export const stands: Record<Exclude<ItemId, 'ribbon'>, Spot> = {
    clock: { x: 20.9, z: -9.95 },
    map: { x: 23, z: -9.95 },
    bell: { x: 21.7, z: -7.15 },
    phone: { x: 23.8, z: -7.15 },
    tape: { x: 21.35, z: -5.9 },
};
/** The box you push along the wall, from under nothing to under the clock. */
export const BOX = { from: 22.05, to: 20.9, z: -9.98, half: 0.27, h: 0.42 };
/** Where he stands while you ask about something: over the counter, or next to you. */
export const meets: Record<ItemId, Spot> = {
    ribbon: { x: 24, z: -8.85 },
    clock: { x: 22.8, z: -8.95 },
    map: { x: 24.6, z: -8.95 },
    bell: { x: 22.75, z: -8.55 },
    phone: { x: 22.75, z: -8.55 },
    tape: { x: 22.75, z: -8.55 },
};
/** Where he guards his bag in the end, and where the bag lies until then and from then on. */
export const CORNER = { x: 24.75, z: -8.95, face: 0 };
export const BAG = { x: 25.4, z: -6.1 };
export const BAG_BOX: Box = [25.15, 25.65, -6.3, -5.9, 0.6];
export const GUARDED = { x: 25.5, z: -9.3 };
/** Bu waits here when Nam wants to work. */
export const YARD = { x: 24.2, z: -3.7 };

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
export const toys: readonly Toy[] = [
    { id: 'chime', kind: 'chime', x: -2.3, z: -2.2, y: 1.9 },
    { id: 'cat', kind: 'cat', x: 6.4, z: 2.3, y: 0.5 },
    { id: 'machine', kind: 'machine', x: 11.9, z: -2.2, y: 1.2 },
    { id: 'radio', kind: 'radio', x: 21.8, z: -2.35, y: 1.3 },
    {
        id: 'vendor',
        kind: 'person',
        says: said.noodles,
        x: 27.87,
        z: -2.1,
        y: 1.5,
    },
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
/** Too long to go round, low enough to jump over. */
export const crates: readonly Box[] = [
    [26.35, 26.8, -9, -7.2, 0.32],
    [34, 34.45, LANE.north, LANE.south, 0.32],
    [44.6, 45.05, LANE.north, LANE.south, 0.32],
    [BACK.x0, BACK.x1, -17.4, -16.95, 0.32],
];

/** Where Nam waits for you, then runs on along the way to the next one. */
export const rests: readonly Rest[] = [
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
    { area: [26.3, 31.5, -15, -6.6], from: { x: 30.8, z: -5.6, y: 1.8 } },
    { area: [36, 52.6, -14.6, -6.6], from: { x: 43.6, z: -9.2, y: 1.9 } },
    { area: [46, 53, -27, -14.8], from: { x: 46.8, z: -18.5, y: 1.9 } },
];
/** Who else is out tonight: they saw him run. */
export const people = {
    vendor: { x: 27.87, z: -2.1, face: 0.1 },
    vendorBehind: { x: 30.8, z: -5.6, face: Math.PI },
    auntie: { x: 43.6, z: -9.2, face: -0.9 },
    uncle: { x: 46.8, z: -18.5, face: 0.9 },
} as const;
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
export const roofs: readonly Area[] = [SHOP, [25.3, 30.7, -5, -1.7]];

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

const always: Group = {
    key: 'always',
    list: [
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
        wallZ(EAST + 0.1, NORTH, SOUTH, 0.8),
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
        tyres(TYRES.x - 0.4, TYRES.z),

        // The gates of the wrong houses stay shut
        ...(['flowers', 'green'] as const).map((id) => {
            const { x, z, w } = gates[id];
            return solid(x - w / 2, x + w / 2, z - 0.3, z, 2.2);
        }),

        // Inside the shop
        wallZ(SHOP[0], SHOP[2], SHOP[3], 2.9, '#94638f'),
        wallX(SHOP[0], SHOP[1], SHOP[2], 2.9, '#94638f'),
        shopWall(22.5, SHOP[2], items.clock.x, items.map.x),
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
        { piece: 'bike', at: [36, 1.95] },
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
        // Two motorbikes: one before each way to the left
        scooter(37, -9.2, C.blue),
        scooter(45.95, -9.2, '#e0312f'),
        // Those who saw him
        round(27.87, -2.1, 0.2),
        round(43.6, -9.2, 0.24),
        round(46.8, -18.5, 0.24),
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
    ],
};

function BACK_LANE() {
    return [BACK.x0, BACK.x1, PLAZA[2], NORTH] as const;
}

export const groups: readonly Group[] = [
    always,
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
        home(36.6, 40.4, NORTH, { floors: 0, wall: C.butter }),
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

/** The ground as it is when everything is open. `mission` closes what is shut. */
export const street = toPlace(
    groups.flatMap(({ list }) => list),
    START,
);
export const shut: Record<'shop' | 'backDoor' | 'plaza' | 'inside', Box> = {
    /** Nobody walks away from a question. */
    inside: [23.3, 25.1, -5.1, -4.9, 2],
    shop: [gates.shop.x - 0.9, gates.shop.x + 0.9, NORTH - 0.2, NORTH, 2],
    backDoor: BACK_DOOR,
    plaza: PLAZA_GATE,
};

export const map: StreetMap = {
    place: street,
    groups,
    rooms: [{ area: SHOP, h: 2.9, front: 'shop' }],
    roofs,
    toys,
    puddles,
    sheets,
    // The first one falls over behind Nam.
    crates: crates.slice(1),
    lamps,
    shines,
    middle: -8,
    // Behind Bu's back, with the lights of the theatre at the end of the street
    intro: {
        from: { x: -3.1, y: 1.15, z: -0.55 },
        at: { x: 14, y: 1.9, z: -0.75 },
        face: Math.PI / 2,
    },
};
