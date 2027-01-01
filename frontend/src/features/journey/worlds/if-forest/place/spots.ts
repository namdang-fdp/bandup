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

/* The garden of Mrs. Bay: chapter 2 */

export const YARD: Area = [14, 34, -25, -17];
export const GATEWAY: Area = [23, 25, -26, -25];
export const GARDEN: Area = [6, 42, -48, -26];
export const POND: Area = [18, 30, -41, -34];
/** A little island in the pond. */
export const ISLET = { x: 24, z: -37.6, r: 1.25 };
export const COTTAGE = { x: 12, z: -45.2 };
/** Under the edge of the roof. */
export const ROOF_LAMP = { x: 13.2, y: 2.35, z: -42.5 };
export const HIVE_ROW = { x0: 33.5, x1: 40, z: -43.6 };
export const JAR = { x: 37.4, z: -46 };
export const BUCKET = { x: 31.6, z: -29.4 };
export const BACK_GATE = { x: 24, z: -47.7 };
/** You hide in these, and what you imagine in there comes true. */
export const FLOWERS = {
    lantern: { x: 9.4, z: -38.6 },
    rope: { x: 24, z: -30.2 },
    honey: { x: 39.4, z: -39 },
};

/* What lies around in the camp: chapter 3 */

export const PIP_HOME: Spot = { x: 69.6, z: -39.4 };
export const CAMERA: Spot = { x: 56.2, z: -33.4 };
export const FALLEN_SIGN: Spot = { x: 67, z: -42.4 };
/** A post for the lantern, next to the water. */
export const HOOK: Spot = { x: 59.6, z: -29.4 };
export const WATERSIDE: Spot = { x: 58.2, z: -28.5 };
/** Out of the wind, between the tent and the fire. */
export const LEE: Area = [54.5, 57.2, -39.8, -36.6];

/* The hill: chapter 4. You run north, so left and right are what you see. */

export const LOOKOUT: Area = [50, 80, -72, -58];
/** Four ways out of it. Three of them nobody has used. */
export const EXITS = {
    mud: { x: 51.6, z: -64 },
    bell: { x: 59.5, z: -71 },
    wall: { x: 69, z: -71 },
    burrow: { x: 78.4, z: -65 },
};
export type ExitId = keyof typeof EXITS;

export const TRACK = {
    start: [58, 62, -92, -82],
    fork: [52, 68, -95, -92],
    left: [52, 55, -106, -95],
    right: [65, 68, -102, -95],
    hall: [48, 60, -109, -106],
    under: [49, 52, -116, -109],
    over: [56, 59, -115, -109],
    yard: [48, 60, -119, -116],
    leaves: [49, 52, -127, -119],
    stones: [56, 59, -127, -119],
    edge: [52, 66, -133, -127],
} satisfies Record<string, Area>;
/** Nothing below. Words make a bridge over it. */
export const RIFT: Area = [30, 90, -145, -133];
export const CROSSING = 59;

/* The top: the end of chapter 4, and the boss */

export const TOP: Area = [44, 74, -166, -145];
export const TREE: Spot = { x: 59, z: -163 };
/** Two knots of its roots, flat on top: you can stand on them, and hide there. */
export const KNOTS: readonly Spot[] = [
    { x: 53.6, z: -157.6 },
    { x: 64.4, z: -157.6 },
];
