import type { Vector3 } from 'three';

/** With a `bottom` it hangs overhead: walkers pass below, the camera goes round. */
export type Box = readonly [
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    bottom?: number,
];
export type Circle = readonly [x: number, z: number, radius: number];

/** A spot made for something. `face` is where you look from there. */
export type Use = { x: number; z: number; face: number } & (
    | { kind: 'seat'; height: number }
    | { kind: 'door'; to: 'cafe' }
    /** Kept free for a neighbour. */
    | { kind: 'stand'; name: 'maggie' | 'coBa' }
    /** A square on the ground that plays `note` when stepped on. */
    | { kind: 'tile'; note: number }
);

/** What a map says about its ground, in metres. */
export type Place = {
    /** `face` turns the body, `yaw` the camera behind it. */
    spawn: { x: number; z: number; face: number; yaw: number };
    /** The last resort: walls should stop you long before it. */
    edge: { x0: number; x1: number; z0: number; z1: number };
    boxes: readonly Box[];
    circles: readonly Circle[];
    /** Where there is ground; `top` is how high you stand. */
    floors: readonly Box[];
    uses: readonly Use[];
    groundAt(x: number, z: number): number;
};

/** Radius of the walker. */
export const BODY = 0.2;
/** Room around the camera: less than the walker, or a wall you brush past would block it. */
const LENS = 0.15;

/** Pushes the walker out of anything solid, which also makes them slide along walls. */
export function collide(
    { boxes, circles, edge }: Place,
    x: number,
    z: number,
): [x: number, z: number] {
    // Leaving one thing can push into the next, so go round a few times.
    for (let pass = 0; pass < 6; pass++) {
        for (const [x0, x1, z0, z1, , bottom] of boxes) {
            if (bottom) continue;
            const left = x - x0 + BODY;
            const right = x1 + BODY - x;
            const back = z - z0 + BODY;
            const front = z1 + BODY - z;
            const least = Math.min(left, right, back, front);
            if (least <= 0) continue;
            if (least === left) x -= left;
            else if (least === right) x += right;
            else if (least === back) z -= back;
            else z += front;
        }
        for (const [cx, cz, radius] of circles) {
            const [dx, dz] = [x - cx, z - cz];
            const away = Math.hypot(dx, dz);
            const least = radius + BODY;
            if (away >= least) continue;
            x = cx + (away ? dx / away : 1) * least;
            z = cz + (away ? dz / away : 0) * least;
        }
        x = Math.min(edge.x1, Math.max(edge.x0, x));
        z = Math.min(edge.z1, Math.max(edge.z0, z));
    }
    return [x, z];
}

/** What can be used from here: a door right in front of you, or else the nearest seat. */
export function nearby({ uses }: Place, x: number, z: number) {
    const away = (use: Use) => Math.hypot(use.x - x, use.z - z);
    const nearest = (kind: Use['kind'], reach: number): Use | undefined =>
        uses
            .filter((use) => use.kind === kind && away(use) <= reach)
            .sort((a, b) => away(a) - away(b))[0];
    return nearest('door', 0.75) ?? nearest('seat', 1);
}

/** The square underfoot, by its note. */
export function tileAt({ uses }: Place, x: number, z: number) {
    for (const use of uses)
        if (
            use.kind === 'tile' &&
            Math.max(Math.abs(use.x - x), Math.abs(use.z - z)) < 0.31
        )
            return use.note;
}

/** How far the camera can go from here before it touches a house. */
export function clearDistance(
    { boxes }: Place,
    from: Vector3,
    direction: Vector3,
    want: number,
) {
    let [clear, enter, leave] = [want, 0, 0];
    /** Keeps the part of the way that is between two sides. */
    function between(at: number, by: number, low: number, high: number) {
        const a = (low - at) / by;
        const b = (high - at) / by;
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
    }
    for (const [x0, x1, z0, z1, top, bottom = -Infinity] of boxes) {
        // The camera sees over anything lower than this.
        if (top <= 2) continue;
        enter = 0;
        leave = clear;
        between(from.x, direction.x, x0 - LENS, x1 + LENS);
        between(from.z, direction.z, z0 - LENS, z1 + LENS);
        between(from.y, direction.y, bottom - LENS, top);
        if (enter < leave) clear = enter;
    }
    return clear;
}
