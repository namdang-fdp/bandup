/** What chapter 4 puts on the street, and where things are. */
import type { Suspect } from '../../../data/types';
import { C } from '@/features/town/kit/draw';
import { drawn } from '../../data/parts';
import {
    lamps,
    onStreet,
    puddles,
    shines,
    shut as doors,
} from '../../data/street';
import type { Spot } from '../../logic/spot';
import type { Segment } from '../logic/case';
import { STORIES } from '../logic/tape';
import {
    behind,
    ENTRY,
    yard,
    yardLamps,
    yardPuddles,
    yardShines,
} from './yard';

type Place = Spot & { y: number };
/** At Mr. Tu's booth, where chapter 3 ends. */
export const BEGIN = { x: 59, z: -0.4, face: Math.PI / 2, yaw: 0 };
/** In front of the camera. */
export const SCREEN_STAND: Spot = { x: 60.72, z: -0.8 };
/** What you press E at. */
export const things = {
    /** On the sill of the booth. */
    book: { x: 61.62, z: -1.2, y: 1.15 },
    screen: { x: 60.72, z: -1.2, y: 1.3 },
    /** On the line at the noodle stall. */
    bill: { x: 29.3, z: -1.7, y: 1.55 },
    /** On the counter of the shop. */
    computer: { x: 21.75, z: -7.72, y: 1.2 },
    /** Next to the booth, and on to the theatre. */
    gate: { x: 61.95, z: 0.7, y: 1 },
} satisfies Record<string, Place>;
export const VENDOR: Place = { x: 27.87, z: -2.1, y: 1.9 };
export const TU = { x: 61.2, z: -1.72, face: 0 };

/** At Bu's own door: what the camera sees, and where you see it from. */
export const PARCEL: Spot = { x: 0.6, z: -1.95 };
export const AT_DOOR = { x: -0.6, z: -1.2, reach: 2.6 };
/** Next to each shadow, to think about it. */
export const NEXT_TO: Record<Suspect, Spot> = {
    nam: { x: 15.9, z: -0.3 },
    hoa: { x: 39.95, z: -1.2 },
    tu: { x: 59.5, z: -0.55 },
};
/** When each of them is where their paper puts them. */
export const restOf = (who: Suspect): Spot => {
    const steps = STORIES[who];
    return who === 'hoa' ? steps[4] : steps[steps.length - 1];
};

/** Where you go on after a reload. */
export function resume(segment: Segment, part: number): Spot {
    if (segment === 'papers') return BEGIN;
    if (segment === 'past' || segment === 'gate' || segment === 'think')
        return SCREEN_STAND;
    if (segment === 'call') return part ? behind(part) : ENTRY;
    return behind(3);
}

export const solids = [doors.backDoor, doors.plaza];

/** A line with clips between two posts of the stall. */
const line = drawn(
    ({ inked, ticks }) => {
        for (const x of [28.5, 30.1])
            inked.cyl(0.025, 0.03, 1.85, C.wood, x, 0, -1.72, { sides: 8 });
        ticks.box(1.6, 0.014, 0.014, C.ink, 29.3, 1.72, -1.7);
        for (const [x, h] of [
            [28.75, 0.2],
            [29.85, 0.26],
        ])
            ticks.box(0.17, h, 0.006, C.paper, x, 1.72 - h, -1.7);
    },
    [0, 0],
);
/** The old camera of the booth, and the computer of the shop. */
const machines = drawn(
    ({ inked }) => {
        const box = (x: number, y: number, z: number, s: number, c: string) => {
            inked.box(0.5 * s, 0.4 * s, 0.3 * s, c, x, y + 0.06, z - 0.1 * s);
            inked.box(0.24 * s, 0.07, 0.22 * s, C.ink, x, y, z - 0.08 * s);
        };
        box(things.screen.x, 1.02, -1.3, 0.85, '#8f86a3');
        box(things.computer.x, 0.95, -7.72, 1, C.cream);
        inked.box(0.44, 0.03, 0.14, C.cream, things.computer.x, 0.95, -7.48);
    },
    [0, 0],
);

export const map = onStreet({
    at: BEGIN,
    add: [line, machines, ...yard],
    time: [8, 50],
    puddles: [...puddles, ...yardPuddles],
    lamps: [...lamps, ...yardLamps],
    shines: [...shines, ...yardShines],
});
