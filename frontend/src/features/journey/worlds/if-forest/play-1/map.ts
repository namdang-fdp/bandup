import type { StreetMap } from '../../../street/chapter';
import { campGroups } from '../place/camp';
import { gateGroups } from '../place/gate';
import { forest } from '../place/map';
import { DRIZZLE } from '../place/skies';

/** Next to the bus. */
export const START = { x: 3.4, z: 1, face: 0.6 };

export const map: StreetMap = forest([...gateGroups, ...campGroups()], START, {
    mood: DRIZZLE,
    middle: -20,
    dry: false,
    roofs: [
        [15, 33.6, -5, 4],
        [0, 3, -2.6, -0.9],
        [6, 11.3, -7.5, -3.1],
    ],
    puddles: [
        [7.4, 1.9, 0.7],
        [36, 1.9, 0.75],
        [43.2, 0.6, 0.6],
        [52.4, -7.6, 0.7],
    ],
    lamps: [
        { x: 5.36, z: 3.3 },
        { x: 14.6, z: 2.6 },
        { x: 50.96, z: -7.1 },
        ...[36, 39.5, 43].map((x) => ({ x, z: -4.1 })),
    ],
    // The bus stop, the hut, the way to the tunnel
    intro: {
        from: { x: 30, y: 7, z: 12 },
        at: { x: 24, y: 1, z: -2 },
        face: Math.PI / 2,
    },
});
