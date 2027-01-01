/** What Nam's mission puts on the street. */
import type { Box } from '@/features/town/engine/walk';
import { tyres } from '../../data/parts';
import {
    BACK,
    crates as shared,
    LANE,
    onStreet,
    shut as doors,
    START,
    toys as things,
    WALL,
    type DoorId,
} from '../../data/street';
import type { Toy } from '../../chapter';
import type { Rest } from '../../engine/person';
import type { Area, Spot } from '../../logic/spot';
import type { Step } from '../logic/night';
import type { Post } from '../logic/shop';
import { said, type Branch, type ItemId } from './mission';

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
/** The same, after Nam is gone. */
export const LATER: Record<Step, Spot> = {
    hoa: RESUME.done[0],
    tu: { x: 39, z: -0.8 },
    radio: { x: 60.8, z: -0.5 },
    end: { x: 60.8, z: -0.5 },
};

/** What asks a question, and how high above the floor it is. */
export const items: Record<Exclude<ItemId, 'ribbon'>, Spot & { y: number }> = {
    clock: { x: WALL.clock, z: -10.2, y: 1.95 },
    map: { x: WALL.map, z: -10.2, y: 1.6 },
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
export const TYRES: Spot = { x: 11.6, z: -1.3 };
export const SLIP: Spot = { x: 12.1, z: -0.7 };

/** Where the noodle seller calls from when he has run past behind her. */
export const BEHIND = { x: 30.8, z: -5.6, face: Math.PI };
export const toys: readonly Toy[] = [
    ...things,
    {
        id: 'vendor',
        kind: 'person',
        says: said.noodles,
        x: 27.87,
        z: -2.1,
        y: 1.5,
    },
];
/** The first one falls over behind Nam. */
export const crates: readonly Box[] = [
    [26.35, 26.8, -9, -7.2, 0.32],
    ...shared,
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
export const shut: Record<DoorId | 'inside', Box> = {
    ...doors,
    /** Nobody walks away from a question. */
    inside: [23.3, 25.1, -5.1, -4.9, 2],
};

export const map = onStreet({
    add: [tyres(TYRES.x - 0.4, TYRES.z)],
    toys,
    // Behind Bu's back, with the lights of the theatre at the end of the street
    intro: {
        from: { x: -3.1, y: 1.15, z: -0.55 },
        at: { x: 14, y: 1.9, z: -0.75 },
        face: Math.PI / 2,
    },
});
