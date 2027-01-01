/**
 * Where things are on the island, in metres: x goes east, z goes south, to the camera. From west to
 * east: the pier, the square with its four yards, the bridge, the tower. The clinic stands behind
 * the square, the playground lies before it.
 */
import type { Area, Spot } from '../../../street/logic/spot';

export const PIER: Area = [-10, 0, -1.8, 3.2];
export const SQUARE: Area = [0, 39, -4.6, 4.6];
export const BRIDGE: Area = [39, 46, -1.4, 1.4];
export const YARD: Area = [46, 60, -4.6, 4.6];
export const PLAY: Area = [0, 39, 5, 19];

/** The red bricks: the only way between the flower beds. */
export const RED: Area = [4, 12, -1.15, 1.15];
export const GRASS: Area = [14, 20.5, -2.5, 2.3];
export const STAND: Spot = { x: 24, z: 0.4 };
export const BELL: Spot = { x: 33.2, z: -3.2 };
/** All the loudspeakers of the island hang here. */
export const MAST: Spot = { x: 21.6, z: -3.7 };
export const TOWER: Spot = { x: 54, z: -4.7 };

/** A small loudspeaker on a pole at the beginning of each yard. */
export const SPEAKERS: readonly Spot[] = [
    { x: 3.2, z: -2.6 },
    { x: 13, z: -3.4 },
    { x: 22.6, z: 3.6 },
    { x: 30, z: 3.6 },
    { x: 38, z: -2.6 },
];
