/** Where everybody is in the clinic on the second morning. */
import type { Spot } from '../../../../street/logic/spot';
import { BEDS, clinic } from '../../place/clinic';

export const START: Spot = { x: 24.2, z: -2.4 };
export const map = clinic({ at: { ...START, face: Math.PI, yaw: 0 } });

export const AT_DOOR: Spot = { x: 24.4, z: -4.3 };
export const YEN_DOOR: Spot = { x: 25.1, z: -6.2 };
export const YEN: Spot = { x: 27.8, z: -8.5 };
/** On the edge of a bed. */
export const HANH = { x: BEDS[0], z: -14.15, face: 0 };
export const BAO = { x: BEDS[1], z: -14.15, face: 0 };
/** Flat on his back, his head at the wall. */
export const KIEN = { x: BEDS[2], z: -14.95, face: 0 };
/** Bao holds the door from here. */
export const BAO_DOOR: Spot = { x: 29.6, z: -16.1 };
/** In front of each of them. */
export const near = ({ x, z }: Spot): Spot => ({ x, z: z + 0.75 });

/** Where the sheep are at first. The last one stays with Ms. Yen. */
export const FLOCK: readonly Spot[] = [
    { x: 29.4, z: -6.8 },
    { x: 28, z: -6.4 },
    { x: 26, z: -7.2 },
    { x: 25.4, z: -9 },
    { x: 24.2, z: -8 },
    { x: 23.2, z: -6.6 },
    { x: 23, z: -9.4 },
    { x: 22.2, z: -7.8 },
    { x: 21, z: -6.6 },
    { x: 19.4, z: -6.4 },
    { x: 17, z: -7.2 },
    { x: 27, z: -9.6 },
];
/** They eat here in the end. */
export const MEADOW: readonly Spot[] = [
    { x: 29.6, z: -22 },
    { x: 31.4, z: -23.2 },
    { x: 33.2, z: -21.8 },
    { x: 27.8, z: -23.4 },
    { x: 34.6, z: -23.6 },
    { x: 26.6, z: -21.4 },
    { x: 30.4, z: -24.4 },
    { x: 33, z: -24.6 },
    { x: 35.8, z: -21.2 },
    { x: 28.6, z: -20.8 },
    { x: 25.6, z: -22.8 },
    { x: 32, z: -20.9 },
];
/** When nobody shuts the gate, three of them come back to here. */
export const BACK_IN: readonly Spot[] = [
    { x: 29.4, z: -13.4 },
    { x: 30.6, z: -12.4 },
    { x: 31.8, z: -13.6 },
];
