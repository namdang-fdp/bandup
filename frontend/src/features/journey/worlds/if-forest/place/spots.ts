/**
 * The whole forest in metres, one place for every chapter. `x` goes east, `z` goes south, to the camera.
 * From the bus stop you walk north: gate, stream, camp, hill, and the tree on top. The garden lies to
 * the west of the camp.
 */
import type { Area, Spot } from '../../../street/logic/spot';

export type Stand = Spot & { face: number };
export type High = Spot & { y: number };

/* The gate of the forest: chapter 1 */

export const STOP: Area = [-3, 15.5, -3, 4];
export const CAVE: Area = [15.5, 33, -2.5, 2.5];
export const CLEARING: Area = [33, 46, -4, 4];
/** Behind each stone gate lies a way. */
export const LANES = {
    left: [35, 37, -8, -4],
    middle: [38.5, 40.5, -7, -4],
    right: [42, 44, -7, -4],
} satisfies Record<string, Area>;
export type LaneId = keyof typeof LANES;
export const BEES: Area = [35, 50, -11, -8];
export const MEADOW: Area = [50, 63, -14, -6];
/** The first arm of the stream, the island, and the second arm. */
export const ARM: Area = [44, 70, -17, -14];
export const ISLAND: Area = [51, 62, -21, -17];
export const STREAM: Area = [40, 76, -28, -21];

/** A branch lies over the first arm. */
export const BRANCH = { x: 56.5, z0: -17.2, z1: -13.8 };
/** Where you step from stone to stone: three rows of three, the first one nearest to you. */
export const ROWS = [-22.4, -24.5, -26.6];
export const STONES = [54.4, 56.5, 58.6];

/* The camp: chapters 1 and 3 */

export const CAMP: Area = [46, 73, -44, -28];
export const GORGE: Area = [34, 90, -54, -44];
export const BRIDGE: Area = [63.5, 65.5, -54, -44];
export const TENT: Stand = { x: 53, z: -38.2, face: 0 };
export const ASHES: Spot = { x: 60.2, z: -38.6 };
