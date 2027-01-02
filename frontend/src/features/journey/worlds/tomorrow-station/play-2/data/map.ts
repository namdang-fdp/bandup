import type { Point } from '../../../../street/chapter';
import type { Spot } from '../../../../street/logic/spot';
import { IN, socketAt, station } from '../../place/station';
import { BULBS, type BulbId, type Haunt } from './talk';

export const START = IN.door;
export const NGAN = { x: IN.desk.x, z: IN.desk.z - 0.45, face: 0.1 };
/** Outside the studio, when she has locked it. */
export const OUTSIDE = { x: 15.8, z: -3.9, face: 0.3 };

/** Each bulb stands on a lamp of its own. */
export const lampAt: Record<BulbId, Spot> = {
    because: { x: 9.8, z: -4.1 },
    so: { x: 2.2, z: 9.5 },
    although: { x: 35.6, z: -4.2 },
    however: { x: 46.6, z: -10.4 },
    order: { x: 22.5, z: 8.6 },
    despite: { x: 40.1, z: 2.6 },
};
/** The one to begin with: near, and nobody is there yet. */
export const FIRST: BulbId = 'because';
export const wireAt = (id: BulbId): Point => ({
    ...socketAt(BULBS.indexOf(id)),
    y: 1.7,
});

/** Where the shadow eats, and the ways it looks when it turns round. */
export const haunts: Record<
    Haunt,
    Spot & { eats: number; looks: readonly number[] }
> = {
    store: {
        x: 31.1,
        z: 5.6,
        eats: 0,
        looks: [-Math.PI / 2, Math.PI / 2],
    },
    lobby: {
        x: 10.7,
        z: 3.4,
        eats: Math.PI / 2,
        looks: [-Math.PI / 2, -2.4, -0.7],
    },
    hall: {
        x: 27,
        z: -2.5,
        eats: 0,
        looks: [-Math.PI / 2, Math.PI / 2],
    },
};
/** At the window of the studio, where it laughs about wrong words. */
export const WINDOW = { x: 27, z: -4.1, face: Math.PI };
export const SHOWN = { x: 28.4, z: -8.4, face: 0.1 };
/** Where you hear the news. */
export const LISTEN = { x: 19.8, z: -8.9, face: 0.6 };
export const KHANG_WAY: readonly Spot[] = [
    { x: 15.8, z: -3 },
    { x: 15.8, z: -6 },
    { x: 19.4, z: -6.2 },
    { x: 21.3, z: -8.6 },
];

export const map = station({
    intro: {
        from: { x: 30, y: 21, z: 22 },
        at: { x: 21, y: 0, z: -2 },
        face: Math.PI / 2,
    },
});
