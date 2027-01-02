import { MOODS, type MoodLight } from '@/features/town/engine/sky';
import type { Point } from '../../../../street/chapter';
import type { Area, Spot } from '../../../../street/logic/spot';
import { towerMap } from '../../place/tower';

/** Where you stand when a round begins. */
export const STARTS: readonly (Spot & { face: number })[] = [
    { x: 0, z: 8.6, face: Math.PI },
    { x: 0, z: 12.9, face: Math.PI },
    { x: 0, z: 8.6, face: Math.PI },
    { x: -1.4, z: 5.4, face: Math.PI },
    { x: -1.2, z: 4.6, face: Math.PI },
];

/** The two sheets of round 1. */
export const SHEET = { w: 4.6, d: 3.4 } as const;
export const SHEETS: readonly Spot[] = [
    { x: -4.6, z: 4.4 },
    { x: 4.6, z: 4.4 },
];
export const areaOf = (
    { x, z }: Spot,
    { w, d }: { w: number; d: number },
): Area => [x - w / 2, x + w / 2, z - d / 2, z + d / 2];

/** The slabs of round 2: the next three lie before the one you stand on. */
export const SLAB = { w: 2.1, d: 2, side: 2.4, on: 2.7 } as const;
export const slabAt = (from: Spot, i: number): Spot => ({
    x: from.x + (i - 1) * SLAB.side,
    z: from.z - SLAB.on,
});

export const MAST_AT: Point = { x: 0, z: 1.75, y: 1.3 };
export const NGAN = { x: 2.3, z: 2.1, face: 0.2 };
/** Where Scribble sits down when it is small. */
export const SEAT = { x: 0.7, z: 2.9, face: -0.5 };
export const PIECE_AT: Point = { x: 0.1, z: 2.5, y: 0.5 };

/** The storm took the light; the lamps of the tower give some back. */
export const STORM: MoodLight = {
    ...MOODS.night,
    sky: '#2f2a63',
    ambient: '#d9cdf0',
    ambientPower: 1.25,
};
/** The news is on the air, and the lamps are warm. */
export const CALM: MoodLight = {
    ...MOODS.night,
    sky: '#3d3a78',
    ambient: '#d6b6dc',
    ambientPower: 1.2,
};

export const map = towerMap({
    mood: STORM,
    intro: {
        from: { x: 16, y: 7, z: 22 },
        at: { x: 0, y: 3, z: 0 },
        face: Math.PI,
    },
    time: [20, 30],
});
