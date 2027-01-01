/** What chapter 1 puts on the street, and where the phone has a signal. */
import { C } from '@/features/town/kit/draw';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { drawn, own, round, scooter } from '../../data/parts';
import { onStreet, people, puddles, roofs, START } from '../../data/street';
import type { Spot } from '../../logic/spot';
import type { View } from '../logic/finder';
import type { Guide } from './talk';

/** Who knows where the signal is, and where they stand tonight. */
export const guides: Record<Guide, Spot & { y: number; face: number }> = {
    auntie: { x: 7.2, z: -0.95, y: 1.9, face: 0.5 },
    uncle: { x: 18.1, z: -1.9, y: 1.9, face: 0.3 },
    vendor: { ...people.vendor, y: 1.9 },
};

/** Cardboard would be wet: wooden boxes, low enough to jump onto. */
const TALL = 0.38;
export const stacks: Record<'red' | 'blue', Box> = {
    red: [19.85, 21, -1.85, -0.75, TALL],
    blue: [15.5, 16.65, 1.05, 2.2, TALL],
};
const onTop = (x: number, z: number) =>
    Object.values(stacks).some(
        ([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1,
    );

export type Zone = Spot & {
    /** How high the ground is there. */
    y: number;
    /** You must be this high. */
    above?: number;
    /** How far it wanders to both sides while you stand in it. */
    drift?: Spot;
    /** Where it comes back after it has run out. */
    moves?: readonly Spot[];
    guide?: Guide;
    /** Where you go when you have not understood. */
    fake?: Spot & { r: number; above?: number };
};
/** One for each cluster of `logic/game.ts`. */
export const zones: readonly Zone[] = [
    {
        x: -2.4,
        z: 1,
        y: 0,
        moves: [
            { x: 1.6, z: 0.6 },
            { x: -1.5, z: -0.4 },
        ],
    },
    {
        x: 11.9,
        z: -1.1,
        y: 0,
        drift: { x: 0.9, z: 0.2 },
        moves: [
            { x: 1, z: 0.3 },
            { x: -1, z: 0.3 },
        ],
        guide: 'auntie',
        fake: { x: 9.6, z: 1.6, r: 1.3 },
    },
    {
        x: (stacks.red[0] + stacks.red[1]) / 2,
        z: (stacks.red[2] + stacks.red[3]) / 2,
        y: TALL,
        above: 0.25,
        guide: 'uncle',
        fake: {
            x: (stacks.blue[0] + stacks.blue[1]) / 2,
            z: (stacks.blue[2] + stacks.blue[3]) / 2,
            r: 1.3,
        },
    },
    {
        x: 29.35,
        z: -1.05,
        y: 0,
        drift: { x: 0.35, z: 0.3 },
        guide: 'vendor',
        fake: { x: 26.6, z: -1.3, r: 1.2 },
    },
    {
        x: 0.5,
        z: -1,
        y: 0.1,
        drift: { x: 1, z: 0.3 },
        moves: [
            { x: -1.2, z: 0.2 },
            { x: 0.9, z: 0.5 },
        ],
    },
];
/** Where you go on after a reload, by cluster: a few steps away from it. */
export const resume: readonly Spot[] = [
    START,
    { x: -1.5, z: 0.6 },
    { x: 13.2, z: -0.6 },
    { x: 22, z: 0.4 },
    { x: -3.2, z: 1.1 },
];

export type BinId = 'blue' | 'green';
/** Across the street from Bu's door. You stand in front of one. */
export const bins: Record<BinId, Spot> = {
    blue: { x: -4.1, z: 2.3 },
    green: { x: 5, z: 2.3 },
};
export const stands: Record<BinId, Spot> = {
    blue: { x: -3.7, z: 1.65 },
    green: { x: 5, z: 1.65 },
};
/** From where the photo of 8:05 was taken, and which way. `yaw` like `face`. */
export const PHOTO: Spot & View = { ...stands.blue, yaw: 1.9, h: 0.55 };
export const PARCEL: Spot & { y: number } = { x: 0.75, z: -1.7, y: 0.1 };
const WET = [0.5, 0.8, 0.85] as const;
/** What you can find in the photo. */
export const evidence = {
    parcel: { ...PARCEL, y: 0.3 },
    ground: { x: WET[0], y: 0.03, z: WET[1] },
    theatre: { x: 92, y: 6, z: 0 },
} as const;
export const THEATRE = { x: 92, z: 0 };

const COLOURS = {
    blue: ['#2f63c9', '#4f86ea'],
    green: [C.leafDark, C.leaf],
} as const;
/** Large ones with a lid and wheels, so the colour shows from afar. */
const wheelie = ({ x, z }: Spot, [body, lid]: readonly [string, string]) =>
    own([x, z], {
        draw({ inked }) {
            inked.box(0.58, 0.82, 0.5, body, 0, 0.1, 0);
            inked.box(0.66, 0.09, 0.6, lid, 0, 0.92, 0);
            inked.box(0.5, 0.05, 0.06, lid, 0, 0.86, 0.3);
            for (const side of [-1, 1])
                inked.cyl(0.1, 0.1, 0.08, C.ink, side * 0.27, 0.06, 0.24, {
                    rot: [0, 0, Math.PI / 2],
                });
        },
        boxes: [[-0.33, 0.33, -0.3, 0.3, 1]],
    });
const stack = ([x0, x1, z0, z1, h]: Box) =>
    drawn(
        ({ inked }) => {
            const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
            for (const [x, z, color] of [
                [-1, -1, '#d9a066'],
                [1, -1, '#c98d55'],
                [-1, 1, '#c98d55'],
                [1, 1, '#d9a066'],
            ] as const) {
                const [cx, cz] = [(x * w) / 2, (z * d) / 2];
                inked.box(w - 0.03, h, d - 0.03, color, cx, 0, cz);
                inked.box(w - 0.02, 0.05, d - 0.02, '#a8703f', cx, h / 2, cz);
            }
        },
        [(x0 + x1) / 2, (z0 + z1) / 2],
    );
/** The plastic stool of every noodle stall. */
const stool = (x: number, z: number) =>
    own([x, z], {
        draw({ inked }) {
            for (const a of [-1, 1])
                for (const b of [-1, 1])
                    inked.box(
                        0.06,
                        0.4,
                        0.06,
                        '#e0a400',
                        a * 0.16,
                        0,
                        b * 0.16,
                    );
            inked.box(0.44, 0.07, 0.44, C.sun, 0, 0.4, 0);
        },
        circles: [[0, 0, 0.24]],
    });

const add: readonly Placed[] = [
    round(guides.auntie.x, guides.auntie.z, 0.24),
    round(guides.uncle.x, guides.uncle.z, 0.24),
    scooter(21.95, -1.3, '#e0312f'),
    scooter(17.6, 1.7, C.blue),
    stack(stacks.red),
    stack(stacks.blue),
    stool(zones[3].x - 0.95, -1.05),
    stool(zones[3].x + 0.95, -1.05),
    wheelie(bins.blue, COLOURS.blue),
    wheelie(bins.green, COLOURS.green),
];

const street = onStreet({
    add,
    // They stand somewhere else tonight, and nobody has seen the prints yet.
    without: ['prints', 'auntie', 'uncle', 'redScooter', 'blueScooter'],
    roofs: [...roofs, [25.3, 30.7, -1.7, -0.5]],
    // One right in front of the lens, so the photo shows how wet it was
    puddles: [...puddles, WET],
    time: [8, 20],
    intro: {
        from: { x: -3.1, y: 1.15, z: -0.55 },
        at: { x: 14, y: 1.9, z: -0.75 },
        face: 0.4,
    },
});
const { groundAt } = street.place;
export const map = {
    ...street,
    place: {
        ...street.place,
        groundAt: (x: number, z: number) =>
            onTop(x, z) ? TALL : groundAt(x, z),
    },
};
