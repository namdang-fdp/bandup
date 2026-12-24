import { C } from '../engine/palette';
import type { Mood } from '../engine/sky';
import type { Place } from '../engine/walk';
import type { Placed } from '../kit';
import { toPlace } from '../kit/assemble';

/*
 * Hẻm Bậc Thang, in metres. You start at [0, 0]; -z leads deeper in.
 * Three stretches: up to the bend, behind the café, then up to the well.
 * Houses along a stretch follow its width and BEND. Moving LAST also means moving
 * the yard and the houses on the bend. alley.test.ts finds any gap that leaves.
 */
const WIDTH = { first: 3.6, bend: 3.4, last: 3.2, nook: 2 };
const START = 2.6;
const BEND = -26.1;
const LAST = -12;
const YARD = { x0: -17, x1: -7, z0: -52, z1: -42 };
const NOOK = -48.2;

const left = -WIDTH.first / 2;
const right = WIDTH.first / 2;
const bendSouth = BEND + WIDTH.bend / 2;
const bendNorth = BEND - WIDTH.bend / 2;
const lastWest = LAST - WIDTH.last / 2;
const lastEast = LAST + WIDTH.last / 2;
const nookSouth = NOOK + WIDTH.nook / 2;
const nookNorth = NOOK - WIDTH.nook / 2;

/** The café looks back down the alley, over its own yard. */
export const CAFE = { x0: left - 8, front: -19 };
/** The bookshop faces that yard, a step back. */
const BOOKS = { z0: -18.2, z1: -14.2, back: 1 };
const COVERED = { x0: left - 4.7, z0: -13, z1: -4.6 };

type House = Extract<Placed, { piece: 'house' }>['options'];

/** Houses side by side along x, from z0 down to z1. Their widths are shares of that length, and each has its own seed. */
function row(
    x: number,
    z0: number,
    z1: number,
    turn: 1 | 3,
    seed: number,
    houses: House[],
): Placed[] {
    const share = (z0 - z1) / houses.reduce((sum, { w }) => sum + w, 0);
    let z = z0;
    return houses.map((options, i) => {
        const w = options.w * share;
        z -= w;
        return {
            piece: 'house',
            at: [x, z + w / 2],
            turn,
            seed: seed + i,
            options: { ...options, w },
        };
    });
}

const ground = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    look: { h?: number; color?: string; walkable?: boolean } = {},
): Placed => ({
    piece: 'floor',
    at: [(x0 + x1) / 2, (z0 + z1) / 2],
    options: { w: x1 - x0, d: z1 - z0, ...look },
});

type WallLook = Omit<Extract<Placed, { piece: 'wall' }>['options'], 'w'> & {
    /** Which way its front looks. */
    turn?: number;
};
const wallAlongX = (
    x0: number,
    x1: number,
    z: number,
    { turn = 0, ...look }: WallLook = {},
): Placed => ({
    piece: 'wall',
    at: [(x0 + x1) / 2, z],
    turn,
    options: { w: x1 - x0, ...look },
});
const wallAlongZ = (
    x: number,
    z0: number,
    z1: number,
    { turn = 1, ...look }: WallLook = {},
): Placed => ({
    piece: 'wall',
    at: [x, (z0 + z1) / 2],
    turn,
    options: { w: z1 - z0, ...look },
});

const nap = (
    mood: Mood,
    at: Placed['at'],
    height: number,
    turn = 0,
): Placed => ({ piece: 'nap', at, turn, options: { mood, height } });

/** A row of plants, its flowers on the side away from the wall. */
const pots = (
    x: number,
    z: number,
    n: number,
    seed: number,
    turn: number,
): Placed => ({
    piece: 'pots',
    at: [x, z],
    turn,
    seed,
    options: { n },
});

/** Bulbs from one spot to another. */
const lights = (
    [x0, z0]: readonly [number, number],
    [x1, z1]: readonly [number, number],
    h: number,
    pool = false,
): Placed => ({
    piece: 'lights',
    at: [x0, z0],
    options: { to: [x1 - x0, z1 - z0], h, pool },
});

export const alleyMap: readonly Placed[] = [
    // Ground, only where you can walk
    ground(left, right, bendNorth, 2.4),
    ground(right, right + BOOKS.back, BOOKS.z0, BOOKS.z1, {
        h: 0.13,
        color: C.pave,
    }),
    ground(COVERED.x0, left, COVERED.z0, COVERED.z1, { color: C.soil }),
    ground(CAFE.x0, left, CAFE.front, COVERED.z0, { h: 0.13, color: C.pave }),
    ground(lastWest, left, bendNorth, bendSouth),
    ground(lastWest, lastEast, YARD.z1, bendNorth),
    // A hair above the road, so steps sound like stone
    ground(YARD.x0, YARD.x1, YARD.z0, YARD.z1, { h: 0.01, color: C.pave }),
    ground(YARD.x1, 1, nookNorth, nookSouth),
    ground(1, 4, NOOK - 1.9, NOOK + 1.9),
    // Under it all: the street outside, and no sky through the joints. Any lower and a joint
    // shows as specks of ink when the camera is near the ground.
    ground(-20, 9, -58, 5.6, { h: -0.004, walkable: false }),
    { piece: 'low', at: [0, 2.4], options: { w: WIDTH.first, look: 'rope' } },

    // First stretch, left: bánh mì, the covered corner, the café and its yard
    ...row(left, START, COVERED.z1, 1, 10, [
        { w: 3.8, floors: 1, wall: C.clay, shop: 'banhMi', sides: [-1] },
        { w: 3.4, floors: 2, wall: C.blush, front: 'shutter', sides: [1] },
    ]),
    wallAlongX(COVERED.x0, left - 2.4, COVERED.z1, { look: 'old', turn: 2 }),
    wallAlongZ(COVERED.x0, COVERED.z0, COVERED.z1, { look: 'old' }),
    { piece: 'tarp', at: [left - 2.8, -9] },
    wallAlongX(CAFE.x0, COVERED.x0, COVERED.z0, { look: 'old', turn: 2 }),
    {
        piece: 'low',
        at: [COVERED.x0 + 1.5, COVERED.z0],
        options: { w: 3, look: 'hedge' },
    },
    wallAlongZ(CAFE.x0, CAFE.front - 0.1, COVERED.z0 + 0.1, { look: 'old' }),
    pots(-8.3, COVERED.z0 - 0.4, 3, 11, 2),
    {
        piece: 'house',
        at: [(CAFE.x0 + left) / 2, CAFE.front],
        options: {
            w: left - CAFE.x0,
            d: CAFE.front - bendSouth,
            floors: 1,
            shop: 'cafe',
            sides: [1],
        },
    },
    { piece: 'trellis', at: [left - 5.6, -16.9], options: { w: 3.4, d: 2.6 } },
    // From one corner of it to the other
    {
        piece: 'lights',
        at: [left - 7.2, -18.1],
        options: {
            to: [3.2, 2.4],
            h: 3.15,
            sag: 0.04,
            pool: true,
            ground: 0.13,
        },
    },
    {
        piece: 'table',
        at: [left - 5.6, -16.9],
        turn: 0.3,
        options: { seats: 4 },
    },
    {
        piece: 'table',
        at: [left - 5.4, -14.4],
        turn: 0.8,
        options: { seats: 3 },
    },
    { piece: 'table', at: [left - 1.8, -15], turn: 0.1, options: { seats: 2 } },

    // First stretch, right: number 24 and the bookshop, a step back
    ...row(right, START, BOOKS.z1, 3, 20, [
        { w: 4.2, floors: 2, wall: C.cream, front: 'window', sides: [1] },
        { w: 3.4, floors: 1, wall: C.blush, front: 'doors' },
        { w: 3.2, floors: 3, wall: C.butter, front: 'grille' },
        { w: 3.4, floors: 2, wall: C.paper, front: 'shutter' },
        { w: 2.6, floors: 1, wall: C.clay, front: 'window' },
    ]),
    ...row(right + BOOKS.back, BOOKS.z1, BOOKS.z0, 3, 30, [
        { w: 4, floors: 1, wall: C.cream, shop: 'books' },
    ]),
    ...row(right, BOOKS.z0, bendNorth, 3, 40, [
        { w: 3.2, floors: 2, wall: C.blush, front: 'doors' },
        { w: 3.4, floors: 3, wall: C.cream, front: 'grille' },
        { w: 3, floors: 1, wall: C.butter, front: 'window' },
    ]),
    {
        piece: 'board',
        at: [right - 0.02, -2],
        turn: 3,
        options: { text: 'Ngõ Bậc Thang', w: 1.3, y: 2.2 },
    },
    {
        piece: 'board',
        at: [right - 0.02, -9.9],
        turn: 3,
        options: { text: '24', w: 0.4, y: 2.2 },
    },

    // On the way: something to stop at every five seconds
    {
        piece: 'menu',
        at: [left + 1.05, -1.8],
        turn: 0.25,
        options: { text: 'bánh mì 20k' },
    },
    { piece: 'scooter', at: [right - 0.38, -1.8], turn: 1 },
    pots(left + 0.25, -3.7, 3, 1, 1),
    pots(right - 0.25, -7.2, 4, 2, 3),
    pots(right - 0.25, -12.3, 2, 3, 3),
    {
        piece: 'menu',
        at: [right - 0.1, -17.8],
        turn: 0.2,
        options: { text: 'small talk' },
    },
    { piece: 'hopscotch', at: [0, -19.4] },
    { piece: 'lamp', at: [left, -20.4], turn: 1 },
    pots(left + 0.25, -22.4, 3, 5, 1),
    pots(right - 0.25, -24.4, 3, 4, 3),
    // Overhead: from wall to wall, and from the pole at the bend to one outside
    lights([left, -4.8], [right, -12.4], 3.95),
    lights([right, -12.4], [left, -19.1], 3.95),
    lights([left, -19.1], [right, -23.8], 3.95),
    { piece: 'pole', at: [right, 4.4], options: { r: 0.15 } },
    {
        piece: 'wires',
        at: [left + 0.3, -24],
        options: { to: [WIDTH.first - 0.3, 28.4], h: 6.6, n: 3 },
    },

    // The bend: flowers at the end of the view, then the back of the café
    {
        piece: 'house',
        at: [0, bendNorth],
        options: { w: 4.4, floors: 2, wall: C.butter, shop: 'florist' },
    },
    {
        piece: 'house',
        at: [-3.6, bendNorth],
        seed: 50,
        options: { w: 2.8, floors: 1, wall: C.blush, front: 'grille' },
    },
    {
        piece: 'house',
        at: [-6.4, bendNorth],
        seed: 51,
        options: { w: 2.8, floors: 2, wall: C.paper, front: 'window' },
    },
    { piece: 'pole', at: [left + 0.3, -24], options: { r: 0.15 } },
    {
        piece: 'wires',
        at: [left + 0.3, -24],
        options: { to: [-7.7, bendNorth + 24], h: 6.6, n: 3 },
    },
    {
        piece: 'age',
        at: [(CAFE.x0 + left) / 2, bendSouth],
        turn: 2,
        seed: 5,
        options: { w: left - CAFE.x0, h: 4.9 },
    },
    {
        piece: 'stencil',
        at: [-3.4, bendSouth],
        turn: 2,
        options: { text: 'khoan cắt bê tông', w: 1.9 },
    },
    { piece: 'bike', at: [-6.2, bendSouth - 0.4] },
    { piece: 'lamp', at: [-8.4, bendNorth] },
    pots(-9.3, bendNorth + 0.25, 3, 6, 0),
    {
        piece: 'notices',
        at: [lastWest + 0.05, BEND],
        turn: 1,
        options: { w: 1.9 },
    },
    {
        piece: 'house',
        at: [CAFE.x0 - 2.1, bendSouth],
        turn: 2,
        seed: 52,
        options: {
            w: 4.2,
            floors: 1,
            wall: C.clay,
            balcony: false,
            front: 'shutter',
        },
    },

    // Last stretch: a mossy wall, and a house with a radio in the window
    wallAlongZ(lastWest - 0.15, YARD.z1 - 0.15, bendSouth, { look: 'old' }),
    ...row(lastEast, bendNorth, YARD.z1, 3, 60, [
        { w: 3.6, floors: 2, wall: C.cream, front: 'doors', sides: [1] },
        { w: 3.5, floors: 1, wall: C.butter, front: 'radio' },
        { w: 3.5, floors: 2, wall: C.blush, front: 'grille' },
        { w: 3.6, floors: 1, wall: C.paper, front: 'doors', sides: [-1] },
    ]),
    pots(lastEast - 0.25, -38.65, 3, 7, 3),

    // The well, and the locked way up
    wallAlongX(YARD.x0, lastWest - 0.3, YARD.z1, { look: 'old', turn: 2 }),
    wallAlongX(lastEast + 2.6, YARD.x1, YARD.z1),
    ...row(YARD.x0, YARD.z1, YARD.z0, 1, 70, [
        { w: 5, floors: 1, wall: C.butter, front: 'window' },
        { w: 5, floors: 2, wall: C.cream, front: 'doors' },
    ]),
    {
        piece: 'house',
        at: [LAST - 3.2, YARD.z0],
        seed: 80,
        options: {
            w: 3.8,
            floors: 2,
            wall: C.blush,
            front: 'window',
            sides: [1],
        },
    },
    {
        piece: 'house',
        at: [LAST + 3.2, YARD.z0],
        seed: 81,
        options: {
            w: 3.8,
            floors: 1,
            wall: C.paper,
            front: 'shutter',
            sides: [-1],
        },
    },
    { piece: 'gate', at: [LAST, YARD.z0 - 0.1], options: { w: 2.6 } },
    {
        piece: 'stairs',
        at: [LAST, YARD.z0 - 0.5],
        options: { w: 2.6, steps: 14 },
    },
    ...row(YARD.x1, YARD.z1, nookSouth, 3, 82, [
        { w: 5.2, floors: 2, wall: C.cream, front: 'doors', sides: [-1] },
    ]),
    ...row(YARD.x1, nookNorth, YARD.z0, 3, 83, [
        { w: 2.8, floors: 1, wall: C.clay, front: 'shutter', sides: [1] },
    ]),
    { piece: 'well', at: [LAST - 2.3, -46.2], options: { r: 0.75 } },
    { piece: 'tree', at: [LAST + 3, -50], options: { r: 0.3 } },
    { piece: 'bench', at: [LAST + 2, -51.1] },
    pots(YARD.x0 + 0.25, -45.2, 5, 8, 1),
    pots(YARD.x1 - 0.25, -46.5, 2, 9, 3),
    lights([YARD.x0, -47], [YARD.x1, -42.3], 3.95, true),
    lights([YARD.x0, -47], [YARD.x1, -49.4], 3.95, true),

    // The nook, where the washing hangs and a cat will sleep
    wallAlongX(YARD.x1 + 2.5, 1.1, nookSouth + 0.15, {
        h: 2.8,
        look: 'old',
        turn: 2,
    }),
    wallAlongX(YARD.x1 + 2.5, 1.1, nookNorth - 0.15, { h: 2.8, look: 'old' }),
    wallAlongZ(1, nookSouth + 0.1, NOOK + 2),
    wallAlongZ(1, NOOK - 2, nookNorth - 0.1),
    wallAlongX(0.85, 4.15, NOOK + 2),
    wallAlongX(0.85, 4.15, NOOK - 2),
    {
        piece: 'house',
        at: [4, NOOK],
        turn: 3,
        seed: 84,
        options: { w: 4.2, floors: 1, wall: C.butter, front: 'window' },
    },
    ...[-5, -3.6, -2.2].map((x, seed): Placed => ({
        piece: 'laundry',
        at: [x, NOOK],
        turn: 1,
        seed,
        options: { w: WIDTH.nook },
    })),
    { piece: 'bench', at: [3.4, NOOK], turn: 3 },
    { piece: 'basket', at: [3.6, NOOK + 1.25] },
    pots(2.2, NOOK + 1.6, 3, 10, 2),

    // The cat: on the scooter, on Maggie's books, on the tarp, in its basket
    nap('morning', [1.42, -1.44], 0.99),
    nap('noon', [1.95, -16.12], 0.55),
    nap('dusk', [-4.75, -9], 1.12, 1),
    nap('night', [3.6, NOOK + 1.25], 0.2, -0.53),
];

/** What the window of the café looks out on. The rest would stand in the way in there. */
export const seenFromCafe = (placed: Placed) =>
    placed.at[1] > CAFE.front ||
    (placed.piece === 'floor' && placed.options.walkable === false);

export const alley: Place = {
    ...toPlace(alleyMap, { x: 0, z: 0, face: Math.PI, yaw: 0 }),
    // Out of the café and past its tables, looking across at the bookshop
    arrive: { x: -3.56, z: -17.6, face: Math.PI / 2, yaw: -Math.PI / 2 },
};
