/** How far somebody is on the way round, in metres, and what is where. */
import type { Area, Spot } from '../../../../street/logic/spot';

export const ROUND: readonly Spot[] = [
    { x: 4.6, z: 7 },
    { x: 36.2, z: 7 },
    { x: 36.2, z: 16.6 },
    { x: 3.4, z: 16.6 },
    { x: 3.4, z: 6.6 },
];
/** Mr. Kien's lane is inside. */
export const HIS: readonly Spot[] = [
    { x: 6.6, z: 9.1 },
    { x: 32.9, z: 9.1 },
    { x: 32.9, z: 14.1 },
    { x: 6.6, z: 14.1 },
    { x: 6.6, z: 8.9 },
];
const lengths = (way: readonly Spot[]) =>
    way.slice(1).map((to, i) => Math.hypot(to.x - way[i].x, to.z - way[i].z));
export const long = (way: readonly Spot[]) =>
    lengths(way).reduce((sum, each) => sum + each, 0);

/** The share of the way behind somebody, from 0 to 1. `side` is the one they are on, from 0 to 3. */
export function share(at: Spot, side: number) {
    const all = lengths(ROUND);
    const [from, to] = [ROUND[side], ROUND[side + 1]];
    const k =
        ((at.x - from.x) * (to.x - from.x) +
            (at.z - from.z) * (to.z - from.z)) /
        all[side] ** 2;
    const before = all.slice(0, side).reduce((sum, each) => sum + each, 0);
    return (before + Math.max(0, Math.min(1, k)) * all[side]) / long(ROUND);
}
/** Where that share is on a way. */
export function spotAt(way: readonly Spot[], part: number): Spot {
    let left = Math.max(0, Math.min(1, part)) * long(way);
    const all = lengths(way);
    for (const [i, each] of all.entries()) {
        if (left <= each) {
            const k = left / each;
            return {
                x: way[i].x + (way[i + 1].x - way[i].x) * k,
                z: way[i].z + (way[i + 1].z - way[i].z) * k,
            };
        }
        left -= each;
    }
    return way[way.length - 1];
}

export type Rope = { x: number; z0: number; z1: number };
/** Three ropes with bells in a place. Each leaves a gap on one side. */
export const ropesIn = ([x0, x1, z0, z1]: Area): readonly Rope[] =>
    [0, 1, 2].map((i) => ({
        x: x1 - 0.7 - (i * (x1 - x0 - 1.4)) / 2,
        z0: i % 2 ? z0 + 1.45 : z0,
        z1: i % 2 ? z1 : z1 - 1.45,
    }));
/** Going west, right is in the north: that half rolls back. */
export const beltIn = ([x0, x1, z0, z1]: Area): Area => [
    x0,
    x1,
    z0,
    (z0 + z1) / 2 - 0.05,
];
