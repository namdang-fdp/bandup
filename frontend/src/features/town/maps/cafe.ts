import type { Placed } from '../kit';
import { toPlace } from '../kit/assemble';
import type { Place, Room } from '../engine/walk';
import { CAFE } from './alley';

/*
 * Inside Mây, in the same metres as the alley: right behind the front you see there,
 * so its window looks out on the real yard. cafe.test.ts finds gaps, and walls in your way.
 */
const HEIGHT = 3.3;
const room: Room = {
    // Wider and deeper than the house outside, on the sides nobody sees
    x0: CAFE.x0 - 6,
    x1: CAFE.x0 + 8,
    // Behind the wall of the yard, or that would show inside.
    z0: CAFE.front - 10.25,
    z1: CAFE.front - 0.25,
    // Under the beams
    top: HEIGHT - 0.2,
};
const w = room.x1 - room.x0;
const d = room.z1 - room.z0;
const [x, z] = [room.x0 + w / 2, room.z0 + d / 2];

/** The door is where the one outside is. */
const DOOR = -3.56;
const COUNTER = room.z0 + 2.05;
/** The way behind the counter. */
const PASS = room.z0 + 1.14;
/** Along the counter: where orders are taken, drinks are made and handed over. */
const [ORDER, BREW, SERVE] = [-4.2, -7.5, -9.4];
const byWindow = [-7, room.z1 - 1.5] as const;
const byWall = [-10.3, room.z1 - 2.3] as const;
const inCorner = [-13.6, room.z1 - 3.6] as const;
const byBooks = [-12.6, room.z0 + 3.9] as const;

export const cafeMap: readonly Placed[] = [
    { piece: 'tiles', at: [x, z], options: { w, d } },
    { piece: 'ceiling', at: [x, z], options: { w, d, h: HEIGHT } },
    {
        piece: 'side',
        side: 'front',
        at: [x, room.z1],
        turn: 2,
        options: {
            w,
            h: HEIGHT,
            // Turned around, so left and right swap.
            holes: [
                { kind: 'window', x: x + 6.8, w: 4.8, y: 0.8, h: 1.6 },
                { kind: 'door', x: x - DOOR, w: 1.05, y: 0, h: 2.2 },
            ],
        },
    },
    {
        piece: 'side',
        side: 'back',
        at: [x, room.z0],
        options: { w, h: HEIGHT },
    },
    {
        piece: 'side',
        side: 'left',
        at: [room.x0, z],
        turn: 1,
        options: { w: d, h: HEIGHT },
    },
    {
        piece: 'side',
        side: 'right',
        at: [room.x1, z],
        turn: 3,
        options: { w: d, h: HEIGHT },
    },

    // Where the coffee is made
    {
        piece: 'backbar',
        side: 'back',
        at: [-6.6, room.z0],
        options: { w: 6.6, brew: -0.9, sink: 1.2 },
    },
    { piece: 'fridge', side: 'back', at: [-2.7, room.z0] },
    { piece: 'counter', at: [-6.9, COUNTER], options: { w: 7.2 } },
    { piece: 'post', at: [SERVE, PASS], options: { name: 'serve', face: 0 } },
    {
        piece: 'post',
        at: [BREW, PASS],
        options: { name: 'brew', face: Math.PI },
    },
    {
        piece: 'post',
        at: [-5.4, PASS],
        options: { name: 'sink', face: Math.PI },
    },
    { piece: 'post', at: [ORDER, PASS], options: { name: 'order', face: 0 } },

    // Where it is drunk
    ...[-8.6, -7.6, -6.6].map((at): Placed => ({
        piece: 'barStool',
        at: [at, COUNTER + 0.75],
    })),
    { piece: 'cafeTable', at: byWindow, options: { seats: 2 } },
    {
        piece: 'cafeTable',
        at: byWall,
        turn: 0.5,
        options: { seats: 4, r: 0.55 },
    },
    {
        piece: 'cafeTable',
        at: inCorner,
        turn: 0.2,
        options: { seats: 4, r: 0.55 },
    },
    { piece: 'cafeTable', at: byBooks, turn: 0.6, options: { seats: 2 } },
    {
        piece: 'bookcase',
        side: 'back',
        at: [room.x0 + 2, room.z0],
        options: { w: 3.4 },
    },
    { piece: 'rug', at: byBooks, options: { r: 1.4 } },

    // On the walls, and in the corners nobody needs
    ...[-27.4, -24.6, -21.8].map((at, seed): Placed => ({
        piece: 'picture',
        side: 'left',
        at: [room.x0, at],
        turn: 1,
        seed,
        options: seed === 1 ? { w: 1.5, h: 1 } : { w: 0.9, h: 0.7 },
    })),
    ...[-25.6, -22.6].map((at, seed): Placed => ({
        piece: 'picture',
        side: 'right',
        at: [room.x1, at],
        turn: 3,
        seed: seed + 5,
        options: { w: 1.1, h: 0.8 },
    })),
    {
        piece: 'pots',
        at: [room.x1 - 0.3, room.z0 + 4.4],
        turn: 3,
        seed: 2,
        options: { n: 3 },
    },
    {
        piece: 'pots',
        at: [room.x0 + 0.3, room.z1 - 0.7],
        turn: 1,
        seed: 4,
        options: { n: 3 },
    },
    ...[
        // None in the middle: it would hide you at the table by the window.
        [-9.8, COUNTER] as const,
        [-9, COUNTER] as const,
        [-4.9, COUNTER] as const,
        [-4.1, COUNTER] as const,
        byWindow,
        byWall,
        inCorner,
        byBooks,
    ].map((at): Placed => ({ piece: 'pendant', at, options: { h: HEIGHT } })),
];

export const cafe: Place = {
    ...toPlace(cafeMap, {
        x: DOOR,
        z: room.z1 - 1.45,
        face: Math.PI,
        yaw: 0.35,
    }),
    room,
    bar: {
        door: [DOOR, room.z1 + 0.35],
        entry: [DOOR, room.z1 - 0.9],
        // A little to the side, or your own head would hide them.
        till: [ORDER + 0.4, COUNTER + 0.75],
        aisle: [SERVE, COUNTER + 2],
        pickup: [SERVE - 0.4, COUNTER + 0.75],
        brew: [BREW, PASS],
        serve: [SERVE, PASS],
        menu: [-8.5, room.z0],
        behind: { x0: -10.5, x1: -3.3, z0: room.z0, z1: COUNTER },
    },
};
