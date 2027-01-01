/** Places on the ground, in metres: x to the east, z to the south. */
export type Spot = { x: number; z: number };
export type Area = readonly [x0: number, x1: number, z0: number, z1: number];

export const within = ([x0, x1, z0, z1]: Area, { x, z }: Spot) =>
    x > x0 && x < x1 && z > z0 && z < z1;
export const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** The way to look from one spot to another. */
export const angle = (from: Spot, to: Spot) =>
    Math.atan2(to.x - from.x, to.z - from.z);
/** The same angle, from -PI to PI. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
