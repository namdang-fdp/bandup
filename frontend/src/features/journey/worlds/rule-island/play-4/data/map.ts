/** What stands on each floor of the tower, and where you have to be for it. */
import type { Box } from '@/features/town/engine/walk';
import { solid } from '../../../../street/data/parts';
import type { Area, Spot } from '../../../../street/logic/spot';
import { block, STEP, tower, TOP, TOP_Y, UP, WIDE } from '../../place/tower';

export const START: Spot = { x: 1.6, z: 0.4 };
export const SWITCHES: readonly Spot[] = [
    { x: 3.4, z: -3.3 },
    { x: 7.4, z: -3.3 },
];
/** The gap on the second floor, and the planks over it. */
export const GAP: Area = [21, 23.6, -4, 4];
export const COILS: readonly Spot[] = [
    { x: 18.4, z: -2.8 },
    { x: 18.9, z: 2.2 },
];
export const KEYS: readonly Spot[] = [
    { x: 34.3, z: -3.3 },
    { x: 35.6, z: -3.3 },
];
export const DOORS: readonly Spot[] = [
    { x: 37.6, z: -3.3 },
    { x: 39.8, z: -3.3 },
];
export const WINDOW: Spot = { x: 41.4, z: 0.9 };
export const PADS: readonly Spot[] = [
    { x: 51.2, z: 1.9 },
    { x: 55.2, z: 1.9 },
];
export const SHEEP: Spot = { x: 50, z: -2.7 };
export const MICS: Spot = { x: 69.4, z: -0.4 };
export const RECORDER: Spot = { x: 78.6, z: -0.4 };
/** In front of the big machine, until the end. */
export const CURTAIN: Box = [64, 84, -3.5, -3.2, TOP_Y + 3];

/** The first spot of a floor. */
export const entry = (floor: number): Spot => ({
    x: floor * STEP + 0.9,
    z: 0.3,
});
export const pile = (floor: number): Spot => ({ x: floor * STEP + 1, z: 2.9 });
/** The way out of a floor, shut. */
export const shut = (floor: number): Box => {
    const x = floor * STEP + WIDE;
    return [x - 0.15, x + 0.15, -1, 1, floor * UP + 2.4];
};
/** No way over the planks yet. */
export const noBridge: Box = [GAP[0], GAP[0] + 0.3, -1, 1, UP + 1];

export const map = tower({
    at: { ...START, face: 1.5, yaw: 0 },
    add: [
        block(GAP[0], GAP[1], GAP[2], -1, UP),
        block(GAP[0], GAP[1], 1, GAP[3], UP),
        // The table with the microphones, and the recorder
        solid(
            MICS.x - 0.8,
            MICS.x + 0.8,
            MICS.z - 1.3,
            MICS.z - 0.6,
            TOP_Y + 1,
        ),
        solid(
            RECORDER.x - 0.9,
            RECORDER.x + 0.9,
            RECORDER.z - 1.3,
            RECORDER.z - 0.6,
            TOP_Y + 1,
        ),
        solid(TOP[0], TOP[1], CURTAIN[2] - 0.3, CURTAIN[3], TOP_Y + 3),
    ],
    intro: {
        from: { x: 20, y: 15, z: 30 },
        at: { x: 40, y: 8, z: 0 },
        face: 1.5,
    },
});
