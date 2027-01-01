/** Where you are safe on the top of the hill. Rules without drawing. */
import { away, type Spot } from '../../../street/logic/spot';
import { KNOTS, TREE } from '../place/spots';
import type { Danger } from './talk';

/** How near you have to be to a root, and to the tree. */
export const ROOT = 1.5;
export const NEAR = 6.4;
export const onRoot = (you: Spot) =>
    KNOTS.some((knot) => away(you, knot) < ROOT);
export const isSafe = (danger: Danger, you: Spot): boolean =>
    danger === 'nuts'
        ? you.x > TREE.x + 0.4
        : danger === 'flood'
          ? onRoot(you)
          : away(you, TREE) < NEAR;

/* Round 2: from branch to branch */

/** On the ground, on the thin branch, and next to the flower. `x` is the middle of the first tile. */
export const LEVELS = [
    { x: 66.8, y: 0, z: -156.4 },
    { x: 65.8, y: 2.1, z: -158.8 },
    { x: 62.9, y: 4.6, z: -160.2 },
] as const;
export const TILE = 1.7;
/** The middle of one of the three tiles of a level. */
export const tileAt = (level: number, tile: number) => ({
    ...LEVELS[level],
    x: LEVELS[level].x + tile * TILE,
});
export const tileOf = (level: number, x: number) =>
    Math.max(0, Math.min(2, Math.floor((x - LEVELS[level].x) / TILE + 0.5)));
/** How far you can go to both sides. */
export const edgesOf = (level: number) => ({
    from: LEVELS[level].x - TILE / 2 + 0.2,
    to: LEVELS[level].x + TILE * 2.5 - 0.2,
});
/** Another tile than the last one, and not always the next. */
export const nextTile = (last: number, random: () => number) =>
    (last + (random() < 0.5 ? 1 : 2)) % 3;
