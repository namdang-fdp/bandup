/** Where things are in the bakery. The hall is the same in every chapter. */
import type { Spot } from '../../../street/logic/spot';
import { hall, OVEN } from '../place/hall';

/** The bowl stands right in front of the oven, under the dough. */
export const BOWL: Spot = { x: OVEN.x, z: -8 };
export const IN_OVEN = -11.3;
export const BOWL_R = 0.85;

export const AT = {
    phuc: { x: 5, z: -1 },
    long: { x: 11.6, z: -1 },
    nga: { x: 13, z: 1.2 },
    ngaWorks: { x: 21.4, z: -3.2 },
    /** Where everybody lands when the dough comes out. */
    out: { x: 8.2, z: 3.6 },
    /** In front of the shelf, and where things appear on it. */
    shelf: { x: 12.4, z: -12.7 },
    eggs: { x: 1.9, z: -7.4 },
    oven: { x: 8.2, z: -10.4 },
    /** At the table, after the dough. */
    phucTable: { x: 2.7, z: -10.9 },
    buTable: { x: 2.7, z: -9 },
    longTable: { x: 4.6, z: -11.4 },
    ngaTable: { x: 6.5, z: -11 },
    /** On the table: as high as its top. */
    cake: { x: 1, z: -8.5, y: 0.82 },
    biscuit: { x: 1.1, z: -9.5, y: 0.86 },
    gate: { x: 8.2, z: -2 },
} as const;

/** The bananas on the floor. The first three are left in the end. */
export const BANANAS: readonly Spot[] = [
    { x: 12.2, z: 0.6 },
    { x: 11.6, z: 1.3 },
    { x: 12.3, z: 1.9 },
    { x: 7.2, z: -3.6 },
    { x: 8.8, z: -3.3 },
    { x: 7.9, z: -2 },
    { x: 9.4, z: -1.4 },
    { x: 8.2, z: -0.7 },
    { x: 10.3, z: -0.1 },
    { x: 9, z: 0.5 },
    { x: 7.2, z: 0.6 },
    { x: 11, z: 0.2 },
    { x: 10.2, z: 1.5 },
    { x: 8.6, z: 2 },
    { x: 13.6, z: 2.6 },
    { x: 11.3, z: 2.9 },
];

export const map = hall({
    start: { x: 12.2, z: 9.6, face: -2.6 },
    middle: -3,
    intro: {
        from: { x: 20, y: 9, z: 16 },
        at: { x: 10, y: 1, z: -4 },
        face: Math.PI,
    },
    toys: [{ id: 'cat', kind: 'cat', x: 14.9, z: 4.6, y: 0 }],
});
